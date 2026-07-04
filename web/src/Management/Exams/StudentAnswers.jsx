export function StudentAnswers({ answers }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid xl:grid-cols-4 gap-4 md:grid-cols-2 grid-cols-1">
        {answers.map((answer, index) => (
          <div
            key={index}
            className={
              answer.score === 1
                ? "w-full flex flex-col gap-2 shadow-lg whitespace-nowrap rounded-lg p-4 bg-canvas"
                : "w-full flex flex-col gap-2 shadow-lg whitespace-nowrap rounded-lg p-4 bg-surface"
            }
          >
            <h6 className="font-bold">Question {index + 1}</h6>
            <h6>{answer.question.content}</h6>
            <h6 className="uppercase font-medium underline">Choices:</h6>
            {answer.question.choices?.map((choice, id) => (
              <div key={id} className="flex flex-row gap-4 items-center">
                <label>Option {id + 1}: {choice.content}</label>
              </div>
            ))}
            <div className="w-full font-medium">Answer: Option {answer.answer}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
