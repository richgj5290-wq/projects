import QRCode from "react-qr-code";

export default function JoinQRCode({ code, size = 200 }) {
  const url = `${window.location.origin}/join/${code}`;
  return (
    <div
      style={{
        background: "#fff",
        padding: 16,
        borderRadius: 16,
        display: "inline-flex",
        boxShadow: "0 12px 30px rgba(0,0,0,0.25)",
      }}
    >
      <QRCode value={url} size={size} fgColor="#0f2438" bgColor="#ffffff" />
    </div>
  );
}
