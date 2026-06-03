import { useState } from "react";

export interface IHistoryItem {
  id: number;
  sessionId: string;
  preview: string;
  timestamp: string;
  messageCount: number;
}

const MOCK_HISTORY: IHistoryItem[] = [
  {
    id: 1,
    sessionId: "#4821",
    preview: "Show top 10 orders by revenue",
    timestamp: "Today, 10:30 AM",
    messageCount: 6,
  },
  {
    id: 2,
    sessionId: "#4820",
    preview: "Get all users who signed up last month",
    timestamp: "Today, 9:15 AM",
    messageCount: 4,
  },
  {
    id: 3,
    sessionId: "#4819",
    preview: "Monthly sales breakdown by category",
    timestamp: "Yesterday, 4:52 PM",
    messageCount: 8,
  },
  {
    id: 4,
    sessionId: "#4818",
    preview: "Find duplicate email entries in users table",
    timestamp: "Yesterday, 2:10 PM",
    messageCount: 3,
  },
  {
    id: 5,
    sessionId: "#4817",
    preview: "Average order value by customer segment",
    timestamp: "Mar 01, 11:00 AM",
    messageCount: 5,
  },
];

export default function HistoryPanel() {
  const [history] = useState<IHistoryItem[]>(MOCK_HISTORY);
  const [activeId, setActiveId] = useState<number | null>(null);

  return (
    <div className="panel-container">
      <div className="panel-header">
        <span className="panel-title">Chat History</span>
        <span className="panel-count">{history.length}</span>
      </div>

      {history.length === 0 ? (
        <div className="panel-empty">
          <span>◷</span>
          <p>No history yet</p>
        </div>
      ) : (
        <div className="panel-list">
          {history.map((item) => (
            <div
              key={item.id}
              className={`panel-item clickable ${activeId === item.id ? "active-item" : ""}`}
              onClick={() => setActiveId(item.id)}
            >
              <div className="panel-item-header">
                <span className="panel-item-session">{item.sessionId}</span>
                <span className="panel-item-badge">{item.messageCount} msgs</span>
              </div>
              <div className="panel-item-preview">{item.preview}</div>
              <div className="panel-item-meta">{item.timestamp}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}