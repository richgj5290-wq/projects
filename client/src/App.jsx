import { Routes, Route } from "react-router-dom";
import Home from "./pages/Home.jsx";
import AudienceJoin from "./pages/AudienceJoin.jsx";
import AudienceSession from "./pages/AudienceSession.jsx";
import PresenterNew from "./pages/PresenterNew.jsx";
import PresenterDashboard from "./pages/PresenterDashboard.jsx";
import PresenterStage from "./pages/PresenterStage.jsx";
import NotFound from "./pages/NotFound.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/join" element={<AudienceJoin />} />
      <Route path="/join/:code" element={<AudienceJoin />} />
      <Route path="/audience/:code" element={<AudienceSession />} />
      <Route path="/new" element={<PresenterNew />} />
      <Route path="/presenter/:id" element={<PresenterDashboard />} />
      <Route path="/presenter/:id/stage" element={<PresenterStage />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
