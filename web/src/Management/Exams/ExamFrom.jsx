import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loading } from "@/Components/Loaders/Loading";
import { useCreateExam } from "@/hooks/useExams.js";

export function ExamForm() {
  const [nb_question, setNbQuestion] = useState(0);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [duration, setDuration] = useState(0);
  const [questions, setQuestions] = useState([]);

  const navigate = useNavigate();

  const { dispatch, isPending } = useCreateExam(() => navigate("/exams"));

  const submit = () => {
    dispatch({ nb_question, date, title, duration, questions });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-row justify-between items-center">
        <button
          onClick={(e) => { e.stopPropagation(); navigate("/exams"); }}
          className="text-foreground bg-primary hover:bg-primary-hover rounded-lg h-fit py-2 px-4 flex items-center gap-2"
        >
          <i className="fa-solid fa-arrow-left" />Return to Exams
        </button>
        <h4 className="font-bold">Create New Exams</h4>
      </div>
      <form className="flex flex-col py-4 gap-4">
        <div className="w-full grid grid-cols-4 gap-4">
          <div className="my-2">
            <label className="block uppercase text-foreground font-bold">title</label>
            <input
              className="my-2 p-3 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
              onChange={(e) => setTitle(e.target.value)}
              value={title}
              placeholder="Title"
              type="text"
            />
          </div>
          <div className="my-2">
            <label className="block uppercase text-foreground font-bold">date</label>
            <input
              type="datetime-local"
              className="my-2 p-3 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
              placeholder="Date"
              onChange={(e) => setDate(e.target.value)}
              value={date}
            />
          </div>
          <div className="my-2">
            <label className="block uppercase text-foreground font-bold">Number of Questions</label>
            <input
              type="number"
              onWheel={(e) => e.target.blur()}
              min="0"
              className="my-2 p-3 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
              placeholder="Number Of questions"
              onChange={(e) => {
                const parsed = parseInt(e.target.value, 10);
                if (!isNaN(parsed)) {
                  setNbQuestion(parsed);
                  setQuestions(Array.from({ length: parsed }, () => ({
                    audio: null, audio_url: "", content: "", answer: "", nb_choice: 4,
                    choices: [{ content: "" }, { content: "" }, { content: "" }, { content: "" }],
                  })));
                } else {
                  setNbQuestion(0);
                  setQuestions([]);
                }
              }}
            />
          </div>
          <div className="my-2">
            <label className="block uppercase text-foreground font-bold">Duration in minutes</label>
            <input
              type="number"
              onWheel={(e) => e.target.blur()}
              className="my-2 p-3 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
              placeholder="Duration"
              onChange={(e) => setDuration(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 w-full">
          {questions.map((question, index) => (
            <div key={index} className="w-full p-4 flex flex-col gap-4 bg-canvas shadow-lg rounded-lg">
              <h5 className="font-bold">Question {index + 1}</h5>
              <div className="w-full my-2">
                <label className="block uppercase text-foreground font-bold">Question</label>
                <textarea
                  className="my-2 p-3 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
                  onChange={(e) => {
                    const temp = [...questions];
                    temp[index].content = e.target.value;
                    setQuestions(temp);
                  }}
                  defaultValue={question.content}
                  placeholder="Question"
                />
                <div className="flex w-full gap-4 items-center my-2">
                  <label>
                    <div className="rounded-full border-dashed  text-foreground flex justify-center gap-4 w-fit p-4 items-center hover:cursor-pointer hover:border-primary transition-all duration-200 ease-in-out hover:text-foreground hover:border-solid">
                      <i className="fa-solid fa-add" />Upload Audio
                    </div>
                    <input
                      className="hidden"
                      type="file"
                      onChange={(e) => {
                        e.preventDefault();
                        const file = e.target.files[0];
                        if (file) {
                          const temp = [...questions];
                          temp[index].audio = file;
                          temp[index].audio_url = URL.createObjectURL(file);
                          setQuestions(temp);
                        }
                      }}
                      accept="audio/*"
                    />
                  </label>
                  <audio controls src={question.audio_url} className="flex-1">
                    Your browser does not support the audio element.
                  </audio>
                </div>
              </div>
              <div className="grid grid-cols-2 w-full gap-4">
                <div className="my-2">
                  <label className="block uppercase text-foreground font-bold">Number of Choices</label>
                  <input
                    type="number"
                    onWheel={(e) => e.target.blur()}
                    min="0"
                    defaultValue={question.nb_choice}
                    className="my-2 p-3 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
                    onChange={(e) => {
                      const parsed = parseInt(e.target.value, 10);
                      const updated = [...questions];
                      if (!isNaN(parsed)) {
                        updated[index].nb_choice = parsed;
                        updated[index].choices = Array.from({ length: parsed }, () => ({ content: "" }));
                        setQuestions(updated);
                      }
                    }}
                  />
                </div>
                <div className="my-2">
                  <label className="block uppercase text-foreground font-bold">Answer</label>
                  <select
                    className="my-2 p-3 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
                    onChange={(e) => {
                      const temp = [...questions];
                      temp[index].answer = e.target.value;
                      setQuestions(temp);
                    }}
                  >
                    <option value="">Select an option</option>
                    {Array.from({ length: question.nb_choice }, (_, i) => (
                      <option key={i} value={i + 1}>Option {i + 1}</option>
                    ))}
                  </select>
                </div>
              </div>
              <label className="block my-2 uppercase text-foreground font-bold">Choices</label>
              {question.choices.map((choice, id) => (
                <input
                  key={id}
                  className="my-2 p-3 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
                  onChange={(e) => {
                    const temp = [...questions];
                    temp[index].choices[id].content = e.target.value;
                    setQuestions(temp);
                  }}
                  defaultValue={choice.content}
                  placeholder={`Choice ${id + 1}`}
                  type="text"
                />
              ))}
            </div>
          ))}
        </div>

        <div className="flex justify-center my-2 w-full">
          <button
            className="text-foreground w-full py-2 bg-primary bg-primary font-bold uppercase px-4 rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
            type="button"
            onClick={submit}
            disabled={isPending}
          >
            {isPending && <Loading width="20px" height="20px" color="white" weight="2px" />}
            Save
          </button>
        </div>
      </form>
    </div>
  );
}
