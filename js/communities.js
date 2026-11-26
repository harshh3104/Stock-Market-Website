// Add each week's WhatsApp invite link BEFORE that week starts.
// Dates are in India Standard Time, format YYYY-MM-DD.
const weeklyCommunities = [
  { start: "2026-11-23", end: "2026-11-29", link: "https://chat.whatsapp.com/L9KSuyyIZHM6PNb3VwZmir" },
  { start: "2026-12-30", end: "2026-12-06", link: "https://chat.whatsapp.com/H5NLYZcF3imHoIVofrEeHh" },
  { start: "2026-12-07", end: "2026-12-13", link: "https://chat.whatsapp.com/C9u0rTduXSNKXqy7coYz2k" },
  { start: "2026-12-14", end: "2026-12-20", link: "https://chat.whatsapp.com/LD7dgdbAfC32Rb3X07cCu1" },
  { start: "2026-12-21", end: "2026-12-27", link: "https://chat.whatsapp.com/JrIKDXgNFIKBC9KRBVxjbH" }
];

function getCurrentCommunity() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(new Date());
  const value = function (type) { return parts.find(function (p) { return p.type === type; }).value; };
  const today = value("year") + "-" + value("month") + "-" + value("day");
  return weeklyCommunities.find(function (c) { return today >= c.start && today <= c.end; });
}