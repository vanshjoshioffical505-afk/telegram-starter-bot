function emaSeries(values, period) {
  if (values.length < period) return [];
  const k = 2 / (period + 1);
  let current = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  const result = [current];

  for (let i = period; i < values.length; i++) {
    current = values[i] * k + current * (1 - k);
    result.push(current);
  }
  return result;
}

function calculateRsi(values, period = 14) {
  if (values.length <= period) return null;

  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const change = values[i] - values[i - 1];
    if (change > 0) gains += change;
    else losses -= change;
  }

  let avgGain = gains / period;
  let avgLoss = losses / period;

  for (let i = period + 1; i < values.length; i++) {
    const change = values[i] - values[i - 1];
    avgGain = (avgGain * 13 + Math.max(change, 0)) / 14;
    avgLoss = (avgLoss * 13 + Math.max(-change, 0)) / 14;
  }

  if (avgLoss === 0) return 100;
  return 100 - 100 / (1 + avgGain / avgLoss);
}

function analyze(prices) {
  const e9 = emaSeries(prices, 9);
  const e21 = emaSeries(prices, 21);
  const e12 = emaSeries(prices, 12);
  const e26 = emaSeries(prices, 26);

  if (!e21.length || !e26.length) {
    throw new Error("Need at least 35 prices.");
  }

  const macd = e26.map((v, i) => e12[i + 14] - v);
  const signal = emaSeries(macd, 9);

  return {
    rsi: calculateRsi(prices),
    ema9: e9.at(-1),
    ema21: e21.at(-1),
    macd: macd.at(-1),
    signal: signal.at(-1)
  };
}

export function registerCommands(bot) {
  bot.command("start", (ctx) =>
    ctx.reply("Welcome to Pocket Signals Bot! ❤️\nSend /help to see commands.")
  );

  bot.command("help", (ctx) =>
    ctx.reply(
      "POCKET SIGNALS BOT\n\n" +
      "/start - Start bot\n" +
      "/help - Commands\n" +
      "/status - Bot status\n" +
      "/signal - Signal status\n" +
      "/analyze - Analyze prices\n\n" +
      "Example:\n/analyze 1.1000,1.1002,1.1001\n\n" +
      "Provide at least 35 closing prices, oldest first."
    )
  );

  bot.command("ping", (ctx) => ctx.reply("Bot is online!"));

  bot.command("status", (ctx) =>
    ctx.reply(
      "BOT: ONLINE\n" +
      "Market: OTC (requested)\n" +
      "Timeframe: 5 seconds (requested)\n" +
      "Mode: Both\n" +
      "Indicators: RSI 14, EMA 9/21, MACD 12/26/9\n" +
      "Live OTC feed: NOT CONNECTED"
    )
  );

  bot.command("signal", (ctx) =>
    ctx.reply(
      "NO LIVE SIGNAL YET\n\n" +
      "Live Pocket Option OTC data is not connected.\n" +
      "Use /analyze with at least 35 closing prices for manual analysis."
    )
  );

  bot.command("analyze", (ctx) => {
    const raw = ctx.match?.trim() || "";
    const prices = raw.split(/[,\s]+/).filter(Boolean).map(Number);

    if (prices.length < 35 || prices.some(
      n => !Number.isFinite(n) || n <= 0
    )) {
      return ctx.reply(
        "Please send at least 35 positive closing prices.\n" +
        "Example: /analyze 1.1000,1.1002,1.1001"
      );
    }

    try {
      const x = analyze(prices);
      const bullish =
        x.ema9 > x.ema21 &&
        x.macd > x.signal &&
        x.rsi >= 50 && x.rsi < 70;

      const bearish =
        x.ema9 < x.ema21 &&
        x.macd < x.signal &&
        x.rsi <= 50 && x.rsi > 30;

      const result = bullish
        ? "🟢 BULLISH CONDITIONS"
        : bearish
          ? "🔴 BEARISH CONDITIONS"
          : "🟡 WAIT / MIXED CONDITIONS";

      return ctx.reply(
        result + "\n\n" +
        "RSI 14: " + x.rsi.toFixed(2) + "\n" +
        "EMA 9: " + x.ema9.toFixed(8) + "\n" +
        "EMA 21: " + x.ema21.toFixed(8) + "\n" +
        "MACD: " + x.macd.toFixed(8) + "\n" +
        "MACD Signal: " + x.signal.toFixed(8) + "\n\n" +
        "Prices analyzed: " + prices.length + "\n" +
        "Manual indicator analysis only. Not a guaranteed prediction."
      );
    } catch (error) {
      return ctx.reply("Analysis error: " + error.message);
    }
  });

  bot.on("message:text", (ctx) => {
    if (ctx.message.text.startsWith("/")) return;
    return ctx.reply("Send /help to see available commands.");
  });
}
