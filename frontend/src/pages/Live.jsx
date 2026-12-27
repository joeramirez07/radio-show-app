import ListenButton from "../components/ListenButton/ListenButton";
import { useRadio } from "../context/RadioContext";
import "./Live.css";

export default function Live() {
  const { status } = useRadio();
  const nowPlaying = {
    title: "Diamond Radio SF",
    subtitle: "Curated Soulful Rhythms",
    description:
      "Diamond Radio SF sets itself apart by curating a diverse playlist that spans across different eras and sub-genres of soul-stirring rhythms. With its warm and inviting atmosphere, Diamond Radio SF is a constant source of inspiration, comfort, and joy for music lovers.",
    cover: "/img/diamondradio-cover.jpg", // put your cover graphic in /public/img
    host: "Hosted by Joe Ramirez",
  };

  return (
    <div className="LivePage">
      <div className="LiveCard glass">
        <img src={nowPlaying.cover} alt="Diamond Radio SF" className="cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        <div className="info">
          <h2>{nowPlaying.title}</h2>
          <h4>{nowPlaying.subtitle}</h4>
          <p>{nowPlaying.description}</p>
          <p className="meta">
            <strong>{nowPlaying.host}</strong> • {status.live ? status.title || "Streaming live" : "Off air"}
          </p>
          <ListenButton />
        </div>
      </div>
    </div>
  );
}
