/* WakaBack: prices and payment words for any country.
   Payments on the web are charged in naira, so visitors outside Nigeria also see an approximate US dollar price. */
(function () {
  var USD_RATE = 1500; // about how many naira make one US dollar (only for showing an approximate price)
  var ng = false;
  try { ng = Intl.DateTimeFormat().resolvedOptions().timeZone === "Africa/Lagos"; } catch (e) {}
  if (!ng) try { ng = /-NG$/i.test(navigator.language || ""); } catch (e) {}
  function naira(n) { return "\u20a6" + Number(n).toLocaleString("en-US"); }
  function usd(n) { var d = n / USD_RATE; return "US$" + (d >= 1 ? String(Math.round(d)) : d.toFixed(2)); }
  window.WBIntl = {
    ng: ng,
    naira: naira,
    usd: usd,
    /* the main price to show: ₦ in Nigeria, US$ elsewhere */
    money: function (n) { return ng ? naira(n) : usd(n); },
    /* full price with the charged amount: "₦1,500" or "US$1 (₦1,500)" */
    full: function (n) { return ng ? naira(n) : usd(n) + " (" + naira(n) + ")"; },
    /* how people can pay on Paystack's page */
    payWays: function () { return ng ? "card, bank transfer or USSD" : "card"; },
    /* extra line for visitors abroad */
    chargeNote: function () { return ng ? "" : "You're charged in naira (\u20a6); your bank converts it to your currency. US$ prices are approximate."; }
  };
})();
