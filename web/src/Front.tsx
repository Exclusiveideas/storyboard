const newName = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => (n % 36).toString(36)).join("");

export function Front() {
  return (
    <main className="front">
      <h1>Draw a film together</h1>
      <p>
        A storyboard for a whole crew. Sketch the shots, write what happens, and put them in order, all at the same
        time.
      </p>
      <button className="dark" onClick={() => location.assign(`/b/${newName()}#new`)}>
        Start a storyboard
      </button>
      <p className="small">No sign-up. A board is deleted after 7 days without changes.</p>
    </main>
  );
}
