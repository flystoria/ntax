export default function Analytics() {
  return (
    <div className="w-screen h-screen overflow-hidden bg-white">
      <iframe
        src="/analytics.html"
        className="w-full h-full border-0"
        title="ntax Analytics Dashboard"
      />
    </div>
  );
}
