
const $ = id => document.getElementById(id);

const chatBox = $("chatBox");
const userInput = $("userInput");
const micBtn = $("micBtn");
const orb = $("orb");
const voiceStatus = $("voiceStatus");

// ===============================
// CHAT
// ===============================

function addMessage(text, type = "assistant") {
  if (!chatBox) return;

  const div = document.createElement("div");
  div.className = "message " + type;
  div.textContent = text;

  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;
}

function speak(text) {
  if (!$("speakToggle")?.checked) return;
  if (!("speechSynthesis" in window)) return;

  speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = $("language")?.value || "en-IN";
  utterance.rate = 1;
  utterance.pitch = 1;

  const prefix = utterance.lang.substring(0, 2).toLowerCase();
  const voice = speechSynthesis.getVoices().find(v =>
    v.lang.toLowerCase().startsWith(prefix)
  );

  if (voice) utterance.voice = voice;
  speechSynthesis.speak(utterance);
}

// ===============================
// AI CHAT
// ===============================

let conversationHistory = [];

async function askAI(message) {
  addMessage(message, "user");

  const loading = addMessage("JARVIS is thinking...");

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message,
        history: conversationHistory.slice(-10)
      })
    });

    const data = await response.json();
    loading.remove();

    if (!response.ok) {
      throw new Error(data.error || "AI request failed");
    }

    addMessage(data.reply);
    speak(data.reply);

    conversationHistory.push(
      { role: "user", content: message },
      { role: "assistant", content: data.reply }
    );

    conversationHistory = conversationHistory.slice(-10);

  } catch (error) {
    loading.remove();
    addMessage("Sorry, " + error.message);
  }
}
    });

    const data = await response.json();
    loading.remove();

    if (!response.ok) {
      throw new Error(data.error || "AI request failed");
    }

    addMessage(data.reply);
    speak(data.reply);

  } catch (error) {
    loading.remove();
    addMessage("Sorry, " + error.message);
  }
}

// ===============================
// WIKIPEDIA SEARCH
// ===============================

async function searchWeb(query) {
  addMessage("Searching: " + query);

  try {
    const response = await fetch(
      "/api/search?q=" + encodeURIComponent(query)
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Search failed");
    }

    if (!data.results?.length) {
      addMessage("No results found.");
      return;
    }

    data.results.forEach(result => {
      const div = document.createElement("div");
      div.className = "message assistant";

      const title = document.createElement("b");
      title.textContent = result.title;

      const description = document.createElement("p");
      description.textContent = result.snippet;

      const link = document.createElement("a");
      link.href = result.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Read more";

      div.append(title, description, link);
      chatBox.appendChild(div);
    });

    chatBox.scrollTop = chatBox.scrollHeight;

  } catch (error) {
    addMessage("Search error: " + error.message);
  }
}

// ===============================
// SAFE CALCULATOR
// ===============================

function calculate(expression) {
  const input = expression.replace(/\s/g, "");
  const tokens = input.match(/\d+(?:\.\d+)?|[()+\-*/%]/g);

  if (!tokens || tokens.join("") !== input) {
    throw new Error("Invalid calculation");
  }

  let pos = 0;

  function factor() {
    const token = tokens[pos++];

    if (token === "-") return -factor();
    if (token === "+") return factor();

    if (token === "(") {
      const value = addSub();

      if (tokens[pos++] !== ")") {
        throw new Error("Missing bracket");
      }

      return value;
    }

    const number = Number(token);

    if (!Number.isFinite(number)) {
      throw new Error("Invalid number");
    }

    return number;
  }

  function mulDiv() {
    let value = factor();

    while (["*", "/", "%"].includes(tokens[pos])) {
      const operator = tokens[pos++];
      const next = factor();

      if ((operator === "/" || operator === "%") && next === 0) {
        throw new Error("Cannot divide by zero");
      }

      if (operator === "*") value *= next;
      if (operator === "/") value /= next;
      if (operator === "%") value %= next;
    }

    return value;
  }

  function addSub() {
    let value = mulDiv();

    while (tokens[pos] === "+" || tokens[pos] === "-") {
      const operator = tokens[pos++];
      const next = mulDiv();

      value = operator === "+"
        ? value + next
        : value - next;
    }

    return value;
  }

  const result = addSub();

  if (pos !== tokens.length || !Number.isFinite(result)) {
    throw new Error("Invalid calculation");
  }

  return Number(result.toFixed(8));
}

// ===============================
// CALCULATOR PANEL
// ===============================

function openCalculator() {
  let panel = $("jarvisCalculator");

  if (!panel) {
    panel = document.createElement("section");
    panel.id = "jarvisCalculator";
    panel.className = "panel";

    const heading = document.createElement("h3");
    heading.textContent = "Calculator";

    const input = document.createElement("input");
    input.id = "calculatorInput";
    input.placeholder = "Example: 25 * (4 + 2)";

    const button = document.createElement("button");
    button.id = "calculatorButton";
    button.className = "wide-button";
    button.textContent = "Calculate";

    const output = document.createElement("p");
    output.id = "calculatorResult";

    panel.append(heading, input, button, output);
    document.querySelector(".container").appendChild(panel);

    button.addEventListener("click", runCalculator);

    input.addEventListener("keydown", event => {
      if (event.key === "Enter") runCalculator();
    });
  }

  panel.scrollIntoView({ behavior: "smooth" });
}

function runCalculator() {
  try {
    const result = calculate($("calculatorInput").value);
    $("calculatorResult").textContent = "Result: " + result;
    speak("The answer is " + result);
  } catch (error) {
    $("calculatorResult").textContent = error.message;
  }
}

// ===============================
// LOCAL COMMANDS
// ===============================

function localCommand(message) {
  const text = message.toLowerCase().trim();

  if (/^(hi|hello|hey|namaste)\b/.test(text) ||
      text.includes("नमस्ते")) {
    return "Hello! I am JARVIS. How can I help you?";
  }

  if (text.includes("time") || text.includes("समय") ||
      text.includes("टाइम")) {
    return "The time is " + new Date().toLocaleTimeString();
  }

  if (text.includes("date") || text.includes("तारीख")) {
    return "Today's date is " + new Date().toLocaleDateString();
  }

  if (text.includes("youtube")) {
    window.open("https://www.youtube.com/", "_blank");
    return "Opening YouTube.";
  }
if (text.includes("instagram")) {
  window.open("https://www.instagram.com/", "_blank");
  return "Opening Instagram.";
}

if (text.includes("facebook")) {
  window.open("https://www.facebook.com/", "_blank");
  return "Opening Facebook.";
}

if (text.includes("whatsapp")) {
  window.open("https://web.whatsapp.com/", "_blank");
  return "Opening WhatsApp.";
}
  if (text.includes("google")) {
    window.open("https://www.google.com/", "_blank");
    return "Opening Google.";
  }

  if (text === "calculator" ||
      text.includes("open calculator")) {
    openCalculator();
    return "Opening calculator.";
  }

  if (text === "help" || text.includes("what can you do")) {
    return "I can chat, calculate, search Wikipedia, check weather, tell time, save notes and create reminders.";
  }

  return null;
}

// ===============================
// COMMAND HANDLER
// ===============================

async function runCommand(message) {
  if (!message?.trim()) return;

  const searchMatch = message.match(
    /^(?:search|find)\s+(.+)$/i
  );

  if (searchMatch) {
    addMessage(message, "user");
    await searchWeb(searchMatch[1]);
    return;
  }

  const calcMatch = message.match(
    /^(?:calculate|calc|solve)\s+(.+)$/i
  );

  if (calcMatch) {
    addMessage(message, "user");

    try {
      const result = calculate(calcMatch[1]);
      addMessage("Answer: " + result);
      speak("The answer is " + result);
    } catch (error) {
      addMessage(error.message);
    }

    return;
  }

  const local = localCommand(message);

  if (local) {
    addMessage(message, "user");
    addMessage(local);
    speak(local);
    return;
  }

  await askAI(message);
}

// ===============================
// CHAT FORM
// ===============================

$("chatForm")?.addEventListener("submit", event => {
  event.preventDefault();

  const message = userInput.value.trim();
  if (!message) return;

  userInput.value = "";
  runCommand(message);
});

// ===============================
// QUICK BUTTONS
// ===============================

document.querySelectorAll("[data-command]").forEach(button => {
  button.addEventListener("click", () => {
    const command = button.dataset.command;

    if (command === "weather") {
      getWeather();
    } else if (command === "calculator") {
      openCalculator();
    } else {
      runCommand(command);
    }
  });
});

// ===============================
// WEATHER
// ===============================

function getWeather() {
  if (!navigator.geolocation) {
    addMessage("Location is not supported.");
    return;
  }

  addMessage("Checking your weather...");

  navigator.geolocation.getCurrentPosition(
    async position => {
      try {
        const { latitude, longitude } = position.coords;

        const url =
          `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,weather_code&timezone=auto`;

        const response = await fetch(url);
        if (!response.ok) throw new Error("Weather unavailable");

        const data = await response.json();
        const current = data.current;

        const result =
          `Temperature: ${current.temperature_2m}°C. ` +
          `Humidity: ${current.relative_humidity_2m}%.`;

        addMessage(result);
        speak(result);

      } catch {
        addMessage("Weather service is unavailable.");
      }
    },
    () => addMessage("Please allow location permission.")
  );
}

// ===============================
// VOICE RECOGNITION
// ===============================

const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

let recognition = null;

if (SpeechRecognition && micBtn) {
  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    orb?.classList.add("listening");
    micBtn.textContent = "Listening...";
    if (voiceStatus) voiceStatus.textContent = "I'm listening...";
  };

  recognition.onend = () => {
    orb?.classList.remove("listening");
    micBtn.textContent = "🎙 Start Listening";
    if (voiceStatus) {
      voiceStatus.textContent = "Tap the microphone to talk";
    }
  };

  recognition.onerror = () => {
    if (voiceStatus) voiceStatus.textContent = "Voice error. Try again.";
  };

  recognition.onresult = event => {
    const transcript = event.results[0][0].transcript;
    userInput.value = transcript;
    runCommand(transcript);
  };

  micBtn.addEventListener("click", () => {
    recognition.lang = $("language")?.value || "en-IN";

    try {
      recognition.start();
    } catch {
      if (voiceStatus) voiceStatus.textContent = "Please try again.";
    }
  });

} else if (micBtn) {
  micBtn.disabled = true;
  micBtn.textContent = "Voice not supported";
}

// ===============================
// SAVED DATA
// ===============================

function loadSaved(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

// ===============================
// NOTES
// ===============================

let notes = loadSaved("jarvisNotes");

function renderNotes() {
  const list = $("notesList");
  if (!list) return;

  list.replaceChildren();

  notes.forEach((note, index) => {
    const item = document.createElement("div");
    item.className = "saved-item";

    const text = document.createElement("span");
    text.textContent = note;

    const button = document.createElement("button");
    button.className = "delete-btn";
    button.textContent = "Delete";

    button.addEventListener("click", () => {
      notes.splice(index, 1);
      localStorage.setItem("jarvisNotes", JSON.stringify(notes));
      renderNotes();
    });

    item.append(text, button);
    list.appendChild(item);
  });
}

$("addNote")?.addEventListener("click", () => {
  const input = $("noteInput");
  const value = input.value.trim();

  if (!value) return;

  notes.push(value);
  localStorage.setItem("jarvisNotes", JSON.stringify(notes));

  input.value = "";
  renderNotes();
});

renderNotes();

// ===============================
// REMINDERS
// ===============================

let reminders = loadSaved("jarvisReminders");

function renderReminders() {
  const list = $("remindersList");
  if (!list) return;

  list.replaceChildren();

  reminders.forEach((reminder, index) => {
    const item = document.createElement("div");
    item.className = "saved-item";

    const text = document.createElement("span");
    text.textContent =
      reminder.text + " — " +
      new Date(reminder.time).toLocaleString();

    const button = document.createElement("button");
    button.className = "delete-btn";
    button.textContent = "Delete";

    button.addEventListener("click", () => {
      reminders.splice(index, 1);
      localStorage.setItem("jarvisReminders", JSON.stringify(reminders));
      renderReminders();
    });

    item.append(text, button);
    list.appendChild(item);
  });
}

$("addReminder")?.addEventListener("click", async () => {
  const text = $("reminderText").value.trim();
  const time = $("reminderTime").value;

  if (!text || !time || new Date(time) <= new Date()) {
    alert("Enter a reminder and a future date/time.");
    return;
  }

  reminders.push({ text, time, notified: false });

  localStorage.setItem("jarvisReminders", JSON.stringify(reminders));

  $("reminderText").value = "";
  $("reminderTime").value = "";

  renderReminders();

  if ("Notification" in window &&
      Notification.permission === "default") {
    await Notification.requestPermission();
  }
});

function checkReminders() {
  const now = Date.now();

  reminders.forEach(reminder => {
    if (!reminder.notified &&
        new Date(reminder.time).getTime() <= now) {

      reminder.notified = true;

      const message = "Reminder: " + reminder.text;
      addMessage(message);
      speak(message);

      if ("Notification" in window &&
          Notification.permission === "granted") {
        new Notification("JARVIS Reminder", {
          body: reminder.text
        });
      }
    }
  });

  localStorage.setItem("jarvisReminders", JSON.stringify(reminders));
}

setInterval(checkReminders, 15000);
renderReminders();

console.log("JARVIS AI loaded successfully.");

    