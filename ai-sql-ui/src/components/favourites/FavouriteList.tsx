import { useState } from "react";

export interface IFavourite {
  id: number;
  label: string;
  query: string;
  savedAt: string;
}

const MOCK_FAVOURITES: IFavourite[] = [
  {
    id: 1,
    label: "Top 10 Orders",
    query: "SELECT TOP 10 * FROM orders ORDER BY created_at DESC;",
    savedAt: "Today, 10:32 AM",
  },
  {
    id: 2,
    label: "Monthly Revenue",
    query:
      "SELECT DATE_TRUNC('month', created_at) AS month, SUM(amount) AS revenue FROM orders GROUP BY 1 ORDER BY 1 DESC;",
    savedAt: "Yesterday, 3:14 PM",
  },
  {
    id: 3,
    label: "Active Users",
    query:
      "SELECT COUNT(*) AS active_users FROM users WHERE last_login >= NOW() - INTERVAL '30 days';",
    savedAt: "Mar 01, 9:00 AM",
  },
];

export default function FavouriteList() {
  const [favourites, setFavourites] = useState<IFavourite[]>(MOCK_FAVOURITES);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  function copyQuery(fav: IFavourite) {
    navigator.clipboard.writeText(fav.query).catch(() => {});
    setCopiedId(fav.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  function removeFromFavourites(id: number) {
    setFavourites((prev) => prev.filter((f) => f.id !== id));
  }

  return (
    <div className="panel-container">
      <div className="panel-header">
        <span className="panel-title">Favourites</span>
        <span className="panel-count">{favourites.length}</span>
      </div>

      {favourites.length === 0 ? (
        <div className="panel-empty">
          <span>♡</span>
          <p>No favourites yet</p>
        </div>
      ) : (
        <div className="panel-list">
          {favourites.map((fav) => (
            <div key={fav.id} className="panel-item">
              <div className="panel-item-header">
                <span className="panel-item-label">{fav.label}</span>
                <div className="panel-item-actions">
                  <button
                    className="item-action-btn"
                    onClick={() => copyQuery(fav)}
                    title="Copy SQL"
                  >
                    {copiedId === fav.id ? "✓" : "⎘"}
                  </button>
                  <button
                    className="item-action-btn danger"
                    onClick={() => removeFromFavourites(fav.id)}
                    title="Remove"
                  >
                    ×
                  </button>
                </div>
              </div>
              <div className="panel-item-query">{fav.query}</div>
              <div className="panel-item-meta">{fav.savedAt}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}