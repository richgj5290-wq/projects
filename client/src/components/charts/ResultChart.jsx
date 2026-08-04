import BarChart from "./BarChart.jsx";
import WordCloud from "./WordCloud.jsx";
import Histogram from "./Histogram.jsx";
import AgreeGauge from "./AgreeGauge.jsx";

export default function ResultChart({ question, aggregate, stage = false }) {
  if (!question || !aggregate) return null;
  switch (question.type) {
    case "mc":
      return <BarChart options={question.options} aggregate={aggregate} stage={stage} />;
    case "text":
      return <WordCloud aggregate={aggregate} stage={stage} />;
    case "rating":
      return <Histogram aggregate={aggregate} stage={stage} />;
    case "agree":
      return <AgreeGauge aggregate={aggregate} stage={stage} />;
    default:
      return null;
  }
}
