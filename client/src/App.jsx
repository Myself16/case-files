import { useEffect, useState } from "react";

function App() {
  const [suspects, setSuspects] = useState([]);
  const [result, setResult] = useState("");

  useEffect(() => {
    fetch("http://localhost:5000/suspects")
      .then((res) => res.json())
      .then((data) => setSuspects(data));
  }, []);

  async function accuse(id) {
    const res = await fetch("http://localhost:5000/accuse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ suspectId: id }),
    });
    const data = await res.json();
    const left = data.guessesLeft > 0 ? ` Guesses left: ${data.guessesLeft}` : "";
    setResult(data.message + left);
  }

  return (
    <main>
      <h1>Case Files</h1>
      <h2>{result}</h2>
      {suspects.map((s) => (
        <div key={s.id}>
          <h3>{s.name}</h3>
          <p>{s.role}</p>
          <p>Alibi: {s.alibi}</p>
          <button onClick={() => accuse(s.id)}>Accuse</button>
        </div>
      ))}
    </main>
  );
}

export default App;