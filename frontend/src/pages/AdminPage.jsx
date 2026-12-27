import { useEffect, useState } from "react";
import { apiBase, getJson } from "../utils/api";
import GuestControl from "../components/GuestControl/GuestControl";
import "./AdminPage.css";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const EMPTY = { title: "", host: "", dayOfWeek: 0, startTime: "", endTime: "" };

export default function AdminPage() {
  const [shows, setShows] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [showsMessage, setShowsMessage] = useState("");

  useEffect(() => {
    getJson("/api/shows")
      .then(setShows)
      .catch(() => setShowsMessage("The show database isn't connected, so shows can't be added."));
  }, []);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  // Returns the server's answer, or null after showing what went wrong
  const send = async (path, method, body) => {
    setMessage("");
    try {
      const res = await fetch(`${apiBase()}${path}`, {
        method,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${password}` },
        body: body && JSON.stringify(body)
      });
      const data = await res.json();
      if (res.ok) return data;
      setMessage(data.error || "Something went wrong.");
    } catch {
      setMessage("Can't reach the server.");
    }
    return null;
  };

  const addShow = async (e) => {
    e.preventDefault();
    const newShow = await send("/api/shows", "POST", {
      title: form.title,
      hosts: form.host.trim() ? [form.host.trim()] : [],
      schedule: {
        dayOfWeek: Number(form.dayOfWeek),
        startTime: form.startTime,
        endTime: form.endTime,
        timezone: "America/Los_Angeles"
      }
    });
    if (!newShow) return;
    setShows([...shows, newShow]);
    setForm(EMPTY);
  };

  const deleteShow = async (show) => {
    if (!window.confirm(`Delete "${show.title}"?`)) return;
    if (await send(`/api/shows/${show._id}`, "DELETE")) {
      setShows(shows.filter((s) => s._id !== show._id));
    }
  };

  return (
    <div className="AdminPage">
      <h1>Admin Panel</h1>

      <p>
        <label>
          Admin password{" "}
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
      </p>
      {message && <p className="error-message" role="alert">{message}</p>}

      <GuestControl password={password} send={send} />

      <h2>Add a Show</h2>
      {showsMessage && <p>{showsMessage}</p>}
      <form onSubmit={addShow} className="show-form">
        <input
          type="text"
          name="title"
          placeholder="Show Title"
          value={form.title}
          onChange={handleChange}
          required
        />
        <input
          type="text"
          name="host"
          placeholder="Host"
          value={form.host}
          onChange={handleChange}
        />
        <select
          name="dayOfWeek"
          value={form.dayOfWeek}
          onChange={handleChange}
        >
          <option value={0}>Sunday</option>
          <option value={1}>Monday</option>
          <option value={2}>Tuesday</option>
          <option value={3}>Wednesday</option>
          <option value={4}>Thursday</option>
          <option value={5}>Friday</option>
          <option value={6}>Saturday</option>
        </select>
        <input
          type="time"
          name="startTime"
          value={form.startTime}
          onChange={handleChange}
          required
        />
        <input
          type="time"
          name="endTime"
          value={form.endTime}
          onChange={handleChange}
          required
        />
        <button type="submit">Add Show</button>
      </form>

      <h2>Scheduled Shows</h2>
      <ul className="show-list">
        {shows.map((show) => (
          <li key={show._id}>
            <strong>{show.title}</strong> ({DAYS[show.schedule?.dayOfWeek]}{" "}
            {show.schedule?.startTime}–{show.schedule?.endTime})
            {show.hosts?.length ? ` — ${show.hosts.join(", ")}` : ""}
            <button onClick={() => deleteShow(show)}>Delete</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
