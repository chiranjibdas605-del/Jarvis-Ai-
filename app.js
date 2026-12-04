
const chatBox = document.getElementById("chatBox");
const userInput = document.getElementById("userInput");
const micBtn = document.getElementById("micBtn");
const orb = document.getElementById("orb");
const voiceStatus = document.getElementById("voiceStatus");

function addMessage(text, type) {
  const div = document.createElement("div");
  div.className = "message " + type;
  div.textContent = text;
  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;
}

function speak(text) {
  if (!document.getElementById("speakToggle").checked) return;
  if (!("speechSynthesis" in window)) return;

  speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = document.getElementById("language").value;
  utterance.rate = 1;
  utterance.pitch = 1;

  const voices = speechSynthesis.getVoices();
  const preferred = voices.find(v =>
    v.lang.toLowerCase().startsWith(
      utterance.lang.substring(0, 2).toLowerCase()
    )
  );

  if (preferred) utterance.voice = preferred;
  speechSynthesis.speak(utterance);
}

async function askAI(message) {
  addMessage(message, "user");

  const loading = document.createElement("div");
  loading.className = "message assistant";
  loading.textContent = "JARVIS is thinking...";
  chatBox.appendChild(loading);
  chatBox.scrollTop = chatBox.scrollHeight;

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message })
    });

    const data = await response.json();
    loading.remove();

    if (!response.ok) {
      throw new Error(data.error || "AI request failed");
    }

    addMessage(data.reply, "assistant");
    speak(data.reply);

  } catch (error) {
    loading.remove();
    addMessage("Sorry, " + error.message, "assistant");
  }
}

function localCommand(message) {
  const text = message.toLowerCase().trim();

  if (/\b(hi|hello|hey)\b/.test(text) || text.includes("नमस्ते")) {
    return "Hello! How can I help you?";
  }

  if (text.includes("time") || text.includes("समय") || text.includes("टाइम")) {
    return "The time is " + new Date().toLocaleTimeString();
  }

  if (text.includes("date") || text.includes("तारीख")) {
    return "Today's date is " + new Date().toLocaleDateString();
  }

  if (text === "help" || text.includes("what can you do")) {
    return "I can tell you the time and date, check weather, save notes, set reminders and answer questions using AI.";
  }

  if (text.includes("youtube")) {
    window.open("https://www.youtube.com/", "_blank");
    return "Opening YouTube.";
  }

  if (text.includes("google")) {
    window.open("https://www.google.com/", "_blank");
    return "Opening Google.";
  }

  return null;
}

async function runCommand(message) {
  if (!message.trim()) return;

  const local = localCommand(message);

  if (local) {
    addMessage(message, "user");
    addMessage(local, "assistant");
    speak(local);
    return;
  }

  await askAI(message);
}

document.getElementById("chatForm").addEventListener("submit", e => {
  e.preventDefault();
  const message = userInput.value.trim();
  if (!message) return;

  userInput.value = "";
  runCommand(message);
});

document.querySelectorAll("[data-command]").forEach(button => {
  button.addEventListener("click", () => {
    const command = button.dataset.command;

    if (command === "weather") {
      getWeather();
    } else {
      runCommand(command);
    }
  });
});

// Weather using browser location and Open-Meteo
function getWeather() {
  if (!navigator.geolocation) {
    addMessage("Location is not supported by this browser.", "assistant");
    return;
  }

  addMessage("Checking your weather...", "assistant");

  navigator.geolocation.getCurrentPosition(async position => {
    try {
      const { latitude, longitude } = position.coords;
      const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,weather_code&timezone=auto`;

      const response = await fetch(url);
      const data = await response.json();
      const current = data.current;

      const result =
        `Temperature: ${current.temperature_2m}°C. ` +
        `Humidity: ${current.relative_humidity_2m}%.`;

      addMessage(result, "assistant");
      speak(result);

    } catch {
      addMessage("Weather service is unavailable right now.", "assistant");
    }
  }, () => {
    addMessage("Please allow location permission to check weather.", "assistant");
  });
}

// Voice recognition
const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

let recognition = null;

if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    orb.classList.add("listening");
    micBtn.textContent = "Listening...";
    voiceStatus.textContent = "I'm listening...";
  };

  recognition.onend = () => {
    orb.classList.remove("listening");
    micBtn.textContent = "🎙 Start Listening";
    voiceStatus.textContent = "Tap the microphone to talk";
  };

  recognition.onerror = () => {
    voiceStatus.textContent = "Voice recognition error. Try again.";
  };

  recognition.onresult = event => {
    const transcript = event.results[0][0].transcript;
    userInput.value = transcript;
    runCommand(transcript);
  };

} else {
  micBtn.disabled = true;
  micBtn.textContent = "Voice not supported";
}

micBtn.addEventListener("click", () => {
  if (!recognition) return;
  recognition.lang = document.getElementById("language").value;
  recognition.start();
});

// Notes
let notes = JSON.parse(localStorage.getItem("jarvisNotes") || "[]");

function renderNotes() {
  const list = document.getElementById("notesList");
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

document.getElementById("addNote").addEventListener("click", () => {
  const input = document.getElementById("noteInput");
  const value = input.value.trim();
  if (!value) return;

  notes.push(value);
  localStorage.setItem("jarvisNotes", JSON.stringify(notes));
  input.value = "";
  renderNotes();
});

renderNotes();

// Reminders: notifications work while the page is open
let reminders = JSON.parse(localStorage.getItem("jarvisReminders") || "[]");

function renderReminders() {
  const list = document.getElementById("remindersList");
  list.replaceChildren();

  reminders.forEach((reminder, index) => {
    const item = document.createElement("div");
    item.className = "saved-item";
    item.textContent = reminder.text + " — " +
      new Date(reminder.time).toLocaleString();

    const button = document.createElement("button");
    button.className = "delete-btn";
    button.textContent = "Delete";
    button.addEventListener("click", () => {
      reminders.splice(index, 1);
      localStorage.setItem("jarvisReminders", JSON.stringify(reminders));
      renderReminders();
    });

    item.appendChild(button);
    list.appendChild(item);
  });
}

document.getElementById("addReminder").addEventListener("click", async () => {
  const text = document.getElementById("reminderText").value.trim();
  const time = document.getElementById("reminderTime").value;

  if (!text || !time || new Date(time) <= new Date()) {
    alert("Enter a reminder and a future date/time.");
    return;
  }

  reminders.push({ text, time, notified: false });
  localStorage.setItem("jarvisReminders", JSON.stringify(reminders));

  document.getElementById("reminderText").value = "";
  document.getElementById("reminderTime").value = "";
  renderReminders();

  if ("Notification" in window && Notification.permission === "default") {
    await Notification.requestPermission();
  }
});

function checkReminders() {
  const now = Date.now();

  reminders.forEach(reminder => {
    if (!reminder.notified && new Date(reminder.time).getTime() <= now) {
      reminder.notified = true;
      speak("Reminder: " + reminder.text);

      if ("Notification" in window && Notification.permission === "granted") {
        new Notification("JARVIS Reminder", { body: reminder.text });
      }
    }
  });

  localStorage.setItem("jarvisReminders", JSON.stringify(reminders));
}

setInterval(checkReminders, 15000);
renderReminders();
