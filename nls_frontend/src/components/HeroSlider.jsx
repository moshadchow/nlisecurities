import { useState, useEffect, useRef } from "react";
import Slider from "react-slick";
import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";
import { getCarousal } from "../services/getApi";

const HeroSlider = () => {
  const [sliders, setSliders] = useState([]);
  const [error, setError] = useState(null);
  const sliderRef = useRef(null);

  useEffect(() => {
    const fetchCarousal = async () => {
      try {
        const response = await getCarousal();
        setSliders(response);
      } catch (err) {
        setError(err.message);
      }
    };
    fetchCarousal();
  }, []);

  const settings = {
    dots: true,
    infinite: true,
    speed: 700,
    slidesToShow: 1,
    slidesToScroll: 1,
    autoplay: true,
    autoplaySpeed: 3500,
    fade: true,
    centerMode: false, // Disabled for mobile stability
    centerPadding: "0px",
    variableWidth: false,
    adaptiveHeight: true,
  };

  if (error) return <p>Error: {error}</p>;

  const nextBtn = (props) => {
    const { slickNext } = props;
    return (
      <button
        type="button"
        className="slick-next"
        onClick={() => slickNext()}
        aria-label="Next slide"
        style={{
          position: "absolute",
          top: "50%",
          right: 10,
          transform: "translateY(-50%)",
          background: "rgba(45, 212, 191, 0.2)",
          border: "none",
          color: "white",
          padding: "12px",
          borderRadius: "50%",
          cursor: "pointer",
          width: "44px",
          height: "44px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "18px",
          zIndex: 10,
        }}
      >
        ▶
      </button>
    );
  };

  const prevBtn = (props) => {
    const { slickPrev } = props;
    return (
      <button
        type="button"
        className="slick-prev"
        onClick={() => slickPrev()}
        aria-label="Previous slide"
        style={{
          position: "absolute",
          top: "50%",
          left: 10,
          transform: "translateY(-50%)",
          background: "rgba(45, 212, 191, 0.2)",
          border: "none",
          color: "white",
          padding: "12px",
          borderRadius: "50%",
          cursor: "pointer",
          width: "44px",
          height: "44px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "18px",
          zIndex: 10,
        }}
      >
        ◀
      </button>
    );
  };

  return (
    <div className="hero-slider-wrap header-carousel position-relative">
      <Slider ref={sliderRef} {...settings} nextBtn={nextBtn} prevBtn={prevBtn}>
        {sliders.map((item, i) => (
          <div key={i} className="hero-slide">
            {item.description ? (
              <a
                href={item.description}
                target="_blank"
                rel="noopener noreferrer"
                className="hero-slide-link"
              >
                <img
                  src={`http://127.0.0.1:8000${item.image}`}
                  alt={item.title || `Slide ${i + 1}`}
                  className="hero-slide-image img-fluid w-100"
                />
              </a>
            ) : (
              <img
                src={`http://127.0.0.1:8000${item.image}`}
                alt={item.title || `Slide ${i + 1}`}
                className="hero-slide-image img-fluid w-100"
              />
            )}
          </div>
        ))}
      </Slider>
    </div>
  );
};

export default HeroSlider;
