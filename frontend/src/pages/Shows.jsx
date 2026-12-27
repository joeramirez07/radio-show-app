import '../components/Card.css';
import './Shows.css';

export default function Shows() {
  // For now, just hardcode your shows here
  const shows = [
    {
      title: "Diamond — Soul Sundays",
      image: "/images/diamondradio-sunday.jpg",
      time: "Sundays 8–10 PM",
      description: "Classic & modern soul selections."
    },
    {
      title: "Vinyl Sessions",
      image: "/images/vinyl.jpg",
      time: "Wednesdays 7–9 PM",
      description: "Spinning from the Diamond Radio SF crates."
    },
    {
      title: "Warm Soul Mix",
      image: "/images/warm-soul.jpg",
      time: "Daily • 24/7",
      description: "A rotating mix of warm, soulful grooves."
    }
  ];

  return (
    <div className="ShowsPage">
      <h1 className="shows-title">Our Shows</h1>
      <div className="shows-grid">
        {shows.map((show, i) => (
          <div className="card" key={i}>
            <img src={show.image} alt={show.title} className="show-image" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
            <h2>{show.title}</h2>
            <p className="show-time">{show.time}</p>
            <p className="show-description">{show.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
