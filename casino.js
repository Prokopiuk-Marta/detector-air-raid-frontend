// Казино «Світло є»: гра лише на фронтенді, без запитів до бекенду.
// Баланс у віртуальних кВт·год зберігається в localStorage цього браузера.

const BALANCE_KEY = "casino_balance";
const START_BALANCE = 100;
const SYMBOL_HEIGHT = 96; // висота одного символу на барабані, px (як у casino.css)

// weight — як часто символ випадає: що більше, то частіше.
const SYMBOLS = [
  { icon: "💡", weight: 1, multiplier: 25, text: "СВІТЛО ДАЛИ!" },
  { icon: "⚡", weight: 2, multiplier: 15, text: "Напруга в мережі!" },
  { icon: "🔋", weight: 3, multiplier: 10, text: "Повербанк заряджено!" },
  { icon: "🔦", weight: 4, multiplier: 6, text: "Ліхтарик знайшовся!" },
  { icon: "🕯️", weight: 5, multiplier: 4, text: "Романтичний вечір при свічках." },
];

// Дві однакові — ставку повертаємо. Як у справжньому казино, у середньому «дім» у плюсі.
const PAIR_MULTIPLIER = 1;

let balance = START_BALANCE;
let bet = 10;
let spinning = false;

function loadBalance() {
  try {
    const saved = parseInt(localStorage.getItem(BALANCE_KEY), 10);
    return Number.isNaN(saved) ? START_BALANCE : saved;
  } catch (error) {
    return START_BALANCE;
  }
}

function saveBalance() {
  try {
    localStorage.setItem(BALANCE_KEY, String(balance));
  } catch (error) {
    // Без localStorage гра теж працює, просто баланс не запам'ятається.
  }
}

// Випадковий символ з урахуванням ваги.
function randomSymbol() {
  const total = SYMBOLS.reduce(function (sum, symbol) {
    return sum + symbol.weight;
  }, 0);
  let roll = Math.random() * total;
  for (const symbol of SYMBOLS) {
    roll -= symbol.weight;
    if (roll < 0) {
      return symbol;
    }
  }
  return SYMBOLS[SYMBOLS.length - 1];
}

// Скільки кВт·год виграно і що написати гравцю.
function calculateWin(result) {
  const [a, b, c] = result;
  if (a === b && b === c) {
    return { amount: bet * a.multiplier, text: a.text, jackpot: a.icon === "💡" };
  }
  if (a === b || b === c || a === c) {
    return { amount: bet * PAIR_MULTIPLIER, text: "Майже світло: дві однакові, ставку повернуто.", jackpot: false };
  }
  return { amount: 0, text: "Не пощастило. Світла поки немає.", jackpot: false };
}

function renderBalance() {
  $("#balance").text(balance);
  $(".bet").each(function () {
    $(this).prop("disabled", spinning || Number($(this).data("bet")) > balance);
  });
  $("#spin-button").prop("disabled", spinning || bet > balance);
  $("#refill-button").prop("hidden", balance >= 5);
}

// Ставить на барабан смужку символів: випадкові зверху, результат унизу.
function fillReel($strip, finalSymbol, length) {
  $strip.empty();
  for (let i = 0; i < length - 1; i++) {
    $strip.append($("<div>").addClass("reel__symbol").text(randomSymbol().icon));
  }
  $strip.append($("<div>").addClass("reel__symbol").text(finalSymbol.icon));
}

function addToHistory(result, win) {
  const $history = $("#history");
  $history.find(".list__empty").remove();

  const icons = result.map(function (symbol) {
    return symbol.icon;
  }).join(" ");
  const $amount = $("<span>")
    .addClass("mono history__amount")
    .toggleClass("history__amount--win", win.amount > 0)
    .text(win.amount > 0 ? "+" + win.amount : "−" + bet);

  $history.prepend($("<li>").addClass("list__item history__item").append($("<span>").text(icons), $amount));
  $history.children().slice(5).remove();
}

function spin() {
  if (spinning || bet > balance) {
    return;
  }
  spinning = true;
  balance -= bet;
  saveBalance();
  renderBalance();

  $("#last-win").text(0);
  $(".slot").removeClass("slot--win slot--jackpot");
  $("#message").text("Крутимо...");

  const result = [randomSymbol(), randomSymbol(), randomSymbol()];

  $(".reel__strip").each(function (index) {
    const $strip = $(this);
    const length = 18 + index * 6; // кожен наступний барабан крутиться довше
    fillReel($strip, result[index], length);

    // Миттєво ставимо смужку на початок, потім плавно прокручуємо до результату.
    $strip.css({ transition: "none", transform: "translateY(0)" });
    $strip[0].offsetHeight; // змушуємо браузер застосувати стартову позицію
    $strip.css({
      transition: "transform " + (1 + index * 0.45) + "s cubic-bezier(0.15, 0.85, 0.25, 1)",
      transform: "translateY(-" + (length - 1) * SYMBOL_HEIGHT + "px)",
    });
  });

  setTimeout(function () {
    const win = calculateWin(result);
    balance += win.amount;
    saveBalance();

    $("#last-win").text(win.amount);
    $("#message").text(win.amount > 0 ? win.text + " +" + win.amount + " кВт·год" : win.text);
    $(".slot").toggleClass("slot--win", win.amount > 0).toggleClass("slot--jackpot", win.jackpot);
    addToHistory(result, win);

    spinning = false;
    renderBalance();
  }, 2000);
}

$(function () {
  balance = loadBalance();

  $(".reel__strip").each(function () {
    fillReel($(this), randomSymbol(), 1);
  });

  $(".bet").on("click", function () {
    bet = Number($(this).data("bet"));
    $(".bet").removeClass("is-active");
    $(this).addClass("is-active");
    renderBalance();
  });

  $("#spin-button").on("click", spin);

  $(document).on("keydown", function (event) {
    if (event.code === "Space" && !$(event.target).is("button, input, a")) {
      event.preventDefault();
      spin();
    }
  });

  $("#refill-button").on("click", function () {
    balance += START_BALANCE;
    saveBalance();
    $("#message").text("Генератор завівся: +100 кВт·год. Сусіди не в захваті.");
    renderBalance();
  });

  renderBalance();
});