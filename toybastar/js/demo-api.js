// Демо-данные вместо боевого API: рейтинг, проверка номера и карта работают на вымышленных данных.
(function () {
  "use strict";
  const realFetch = window.fetch.bind(window);
  const rows = (n) => Array.from({ length: n }, (_, i) => ({
    position: i + 1,
    id: 1000001 + i,
    maskedPhone: "7 700 0* *0" + String(i + 1).padStart(2, "0"),
    totalAmount: 25000 - i * 1350
  }));
  const point = (id, lat, lon, name) => ({
    type: "Feature", id, geometry: { type: "Point", coordinates: [lat, lon] }, properties: { balloonContent: name, color: "red" }
  });
  const answer = (path, body) => {
    if (path === "marathon") return { marathonTable: rows(Math.min(Number(body.top) || 10, 15)) };
    if (path === "marathon_player") return { id: 1000007, position: 7, totalAmount: 16900 };
    if (path === "registrations") return {
      registrations: Array.from({ length: 6 }, (_, i) => ({ id: 1000001 + i, ticket: "DEMO-" + (i + 1), regStatus: "OK" }))
    };
    if (path === "points") return {
      type: "FeatureCollection",
      features: [point(1, 43.238, 76.945, "Демо-точка 1"), point(2, 51.128, 71.43, "Демо-точка 2"), point(3, 42.341, 69.59, "Демо-точка 3")]
    };
    return {};
  };
  window.fetch = (url, options) => {
    const m = String(url).match(/^demo-api\/([\w-]+)/);
    if (!m) return realFetch(url, options);
    let body = {};
    try { body = JSON.parse((options && options.body) || "{}"); } catch (e) { /* пустое тело */ }
    return new Promise((resolve) => setTimeout(() => resolve(new Response(JSON.stringify(answer(m[1], body)), {
      status: 200, headers: { "Content-Type": "application/json" }
    })), 300));
  };
})();
