
import "./Reindeer.css";

const flights = [
  {
    id: "sleigh-1",
    image: "/images/santa-reindeer.png",
    direction: "ltr",
    top: "8%",
    size: "large",
    duration: "24s",
    delay: "0s",
  },
  {
    id: "santa-1",
    image: "/images/santa.webp",
    direction: "rtl",
    top: "25%",
    size: "small",
    duration: "20s",
    delay: "7s",
  },
  {
    id: "sleigh-2",
    image: "/images/santa-reindeer.png",
    direction: "rtl",
    top: "38%",
    size: "medium",
    duration: "28s",
    delay: "15s",
  },
  {
    id: "santa-2",
    image: "/images/santa.png",
    direction: "ltr",
    top: "16%",
    size: "small",
    duration: "22s",
    delay: "28s",
  },
  {
    id: "sleigh-3",
    image: "/images/santa-reindeer.png",
    direction: "ltr",
    top: "45%",
    size: "medium",
    duration: "26s",
    delay: "38s",
  },
];

const Reindeer = ({ force = false }) => {
  const date = new Date();
  const isSeason =
    (date.getMonth() === 11 && date.getDate() >= 1) ||
    (date.getMonth() === 0 && date.getDate() <= 6);

  if (!isSeason && !force) return null;

  return (
    <div className="reindeer-sky" aria-hidden="true">
      {flights.map((flight) => (
        <div
          key={flight.id}
          className={`reindeer-flight ${flight.direction} ${flight.size}`}
          style={{
            top: flight.top,
            animationDuration: flight.duration,
            animationDelay: flight.delay,
          }}
        >
          <div className="reindeer-flight-inner">
            <img
              src={flight.image}
              alt=""
              className="reindeer-image"
              draggable="false"
            />

            <div className="reindeer-gifts">
              <span className="gift gift-one">🎁</span>
              <span className="gift gift-two">🎁</span>
              <span className="gift gift-three">✨</span>
              <span className="gift gift-four">🎁</span>
            </div>

            <div className="reindeer-sparkles">
              <span>✦</span>
              <span>·</span>
              <span>✧</span>
              <span>·</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default Reindeer;
