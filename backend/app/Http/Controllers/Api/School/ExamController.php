<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Controller;
use App\Http\Requests\School\CreateAnswersRequest;
use App\Http\Requests\School\StoreExamRequest;
use App\Http\Requests\School\UpdateExamRequest;
use App\Models\Answer;
use App\Models\Exam;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class ExamController extends Controller
{
    public function store(StoreExamRequest $request)
    {
        $data = $request->validated();

        return DB::transaction(function () use ($data) {
            $exam = Exam::create([
                'title' => $data['title'],
                'duration' => $data['duration'],
                'nb_question' => $data['nb_question'],
                'status' => "pending",
                'date' => $data['date'],
                'course_id' => $data['course_id'] ?? null,
                'exam_format' => $data['exam_format'] ?? 'mixed',
            ]);

            foreach ($data['questions'] as $questionData) {
                $question = $exam->questions()->create([
                    'nb_choice' => $questionData['nb_choice'],
                    'content' => $questionData['content'],
                    'answer' => $questionData['answer'],
                ]);

                if (isset($questionData['audio'])) {
                    $file = $questionData['audio'];
                    $file_extension = $file->extension();

                    $bytes = random_bytes(ceil(64 / 2));
                    $hex = bin2hex($bytes);
                    $file_name = substr($hex, 0, 64);

                    $file_url = '/exams/' . $file_name . '.' . $file_extension;

                    Storage::put($file_url, file_get_contents($file));

                    $question->audio()->create(['url' => $file_url]);
                }

                foreach ($questionData['choices'] as $choiceData) {
                    $question->choices()->create(['content' => $choiceData['content']]);
                }
            }

            return response()->json([
                'id' => $exam->id,
                'exam' => $exam->load('questions.choices'),
            ], 200);
        });
    }

    public function create_answers(CreateAnswersRequest $request, $exam)
    {
        $data = $request->validated();

        return DB::transaction(function () use ($request, $data, $exam) {
            $exam = Exam::findOrFail($exam);

            $userId = auth('api')->id() ?? $request->input('user.id');
            $user = User::findOrFail($userId);

            if (! $user->student) {
                return response()->json(['message' => 'Only students can submit exam answers.'], 403);
            }

            if ($exam->status !== 'opened') {
                return response()->json(['message' => 'This exam is not currently open.'], 403);
            }

            $studentId = $user->student->id;

            $existingAnswer = Answer::where('student_id', $studentId)
                ->where('exam_id', $exam->id)
                ->exists();

            if ($existingAnswer) {
                return response()->json(['message' => 'You have already answered this exam.'], 403);
            }

            foreach ($data['answers'] as $answerData) {
                $question = $exam->questions()->findOrFail($answerData['question_id']);
                $submittedAnswer = (string) ($answerData['answer'] ?? '');
                $isCorrect = $submittedAnswer !== '' && $question->isCorrect($submittedAnswer);
                $submittedScore = (float) ($answerData['score'] ?? 0);
                $score = $isCorrect ? ($submittedScore > 0 ? $submittedScore : 1) : 0;

                $answer = new Answer([
                    'answer' => $submittedAnswer,
                    'score' => $score,
                    'student_id' => $studentId,
                    'exam_id' => $exam->id,
                ]);

                $answer->save();

                $question->answers()->save($answer);
                $exam->answers()->save($answer);
            }

            return response()->json(['message' => 'Answers submitted successfully'], 200);
        });
    }

    public function index()
    {
        $exams = Exam::with(['teacher'])->get();
        return response()->json($exams, 200);
    }

    public function student_exam($exam, $studentId)
    {
        $exam = Exam::findOrFail($exam);
        $student_exam = $exam->answers()->where('student_id', $studentId)->get();
        return response()->json($student_exam, 200);
    }

    public function student_exams($studentId)
    {
        $student = Student::with(['user'])->findOrFail($studentId);
        $student['exams'] = $student->exams;
        return response()->json($student, 200);
    }

    public function Teacher_exams($teacherId)
    {
        $teacher_exams = Teacher::with(['exams.answers', 'exams.questions.choices', 'exams.questions.audio'])->find($teacherId);
        return response()->json($teacher_exams, 200);
    }

    public function delete($exam)
    {
        return DB::transaction(function () use ($exam) {
            $exam = Exam::findOrFail($exam);
            $exam->delete();
            return response()->json([
                'id' => $exam->id,
                'exam' => $exam->load('questions.choices'),
            ], 200);
        });
    }

    public function show($exam)
    {
        $examModel = Exam::with([
            'questions.choices',
            'questions.audio',
            'students.answers' => fn ($q) => $q->where('exam_id', $exam)->with('question.choices'),
            'students.user',
            'students.level',
        ])->findOrFail($exam);

        $user = auth('api')->user();
        if ($user && in_array($user->role, ['student', 'parent', 'supervisor'], true)) {
            $examModel->questions->makeHidden(['answer']);
        }

        return response()->json($examModel, 200);
    }

    public function update(UpdateExamRequest $request, $exam)
    {
        $data = $request->validated();

        return DB::transaction(function () use ($data, $exam) {
            $exam = Exam::findOrFail($exam);
            if ($exam->status === 'pending') {
                $exam->update([
                    'title' => $data['title'],
                    'duration' => $data['duration'],
                    'nb_question' => $data['nb_question'],
                    'status' => $data['status'] ?? $exam->status,
                    'course_id' => $data['course_id'] ?? $exam->course_id,
                    'exam_format' => $data['exam_format'] ?? ($exam->exam_format ?: 'mixed'),
                ]);

                return response()->json($exam);
            } else {
                return response()->json(['message' => 'the exam is not in pending state cannot perform any updates'], 400);
            }
        });
    }

    public function close_exam($exam)
    {
        $exam = Exam::findOrFail($exam);
        $exam->update(['status' => 'closed']);
        return response()->json(200);
    }

    public function open_exam($exam)
    {
        $exam = Exam::findOrFail($exam);
        $exam->update(['status' => 'opened']);
        return response()->json(200);
    }
}
