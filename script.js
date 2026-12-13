(() => {
  "use strict";

  const KEY = "leaf_terminal_knowledge_v1";
  const output = document.getElementById("output");
  const input = document.getElementById("commandInput");
  const form = document.getElementById("commandForm");
  const status = document.getElementById("status");
  const memoryCount = document.getElementById("memoryCount");

  let knowledge = readKnowledge();
  let learningQuestion = null;

  function readKnowledge() {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(value) ? value : [];
    } catch {
      return [];
    }
  }

  function saveKnowledge() {
    localStorage.setItem(KEY, JSON.stringify(knowledge));
    updateStatus();
  }

  function updateStatus() {
    memoryCount.textContent = `KNOWLEDGE: ${knowledge.length}`;
  }

  function print(text = "", type = "system") {
    const row = document.createElement("div");
    row.className = `line ${type}`;
    row.textContent = text;
    output.append(row);
    output.scrollTop = output.scrollHeight;
  }

  function normalize(value) {
    return value.toLocaleLowerCase("de-DE")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .trim().replace(/\s+/g, " ");
  }

  function score(a, b) {
    const aa = normalize(a);
    const bb = normalize(b);
    if (!aa || !bb) return 0;
    if (aa === bb) return 1;
    const wa = new Set(aa.split(" "));
    const wb = new Set(bb.split(" "));
    const common = [...wa].filter(word => wb.has(word)).length;
    const union = new Set([...wa, ...wb]).size;
    const overlap = union ? common / union : 0;
    const contains = aa.includes(bb) || bb.includes(aa) ? 0.78 : 0;
    return Math.max(overlap, contains);
  }

  function findKnowledge(question) {
    let best = null;
    let bestScore = 0;
    for (const item of knowledge) {
      const current = score(question, item.question);
      if (current > bestScore) {
        best = item;
        bestScore = current;
      }
    }
    return bestScore >= 0.5 ? best : null;
  }

  function help() {
    print("AVAILABLE COMMANDS", "heading");
    print("help                  Show this command list");
    print("learn                 Teach Leaf a question and answer");
    print("knowledge             Show all saved entries");
    print("search <term>         Search Leaf's knowledge");
    print("delete <number>       Delete a knowledge entry");
    print("edit <number>         Edit a knowledge entry's answer");
    print("clear                 Clear the terminal output");
    print("info                  Information about Leaf");
    print("exit                  Leave learning mode");
    print("");
    print("You can also just type a message or ask a question.");
  }

  function showKnowledge() {
    if (!knowledge.length) {
      print("Meine Wissensdatenbank ist noch leer.", "system");
      return;
    }
    print(`GESPEICHERTES WISSEN (${knowledge.length})`, "heading");
    knowledge.forEach((item, index) => {
      print(`[${index + 1}] ${item.question}`, "success");
      print(`    ${item.answer}`);
    });
  }

  function teachStart() {
    learningQuestion = "";
    print("LEARNING MODE", "heading");
    print("What question should I learn? Type it below.");
    status.textContent = "LEARNING MODE: QUESTION";
  }

  function saveLearnedAnswer(answer) {
    const question = learningQuestion.trim();
    const cleanAnswer = answer.trim();
    if (!question || !cleanAnswer) {
      print("Frage und Antwort dürfen nicht leer sein.", "error");
      learningQuestion = null;
      status.textContent = "SYSTEM READY";
      return;
    }
    const existing = knowledge.find(item => normalize(item.question) === normalize(question));
    if (existing) {
      existing.answer = cleanAnswer;
      print(`Wissen aktualisiert: "${question}"`, "success");
    } else {
      knowledge.push({ question, answer: cleanAnswer, created: new Date().toISOString() });
      print(`Gelernt: "${question}"`, "success");
    }
    saveKnowledge();
    learningQuestion = null;
    status.textContent = "SYSTEM READY";
    print("Danke! Ich werde diese Antwort bei passenden Fragen verwenden.");
  }

  function deleteEntry(rawIndex) {
    const index = Number(rawIndex) - 1;
    if (!Number.isInteger(index) || index < 0 || index >= knowledge.length) {
      print("Ungültige Nummer. Nutze zuerst 'wissen'.", "error");
      return;
    }
    const removed = knowledge.splice(index, 1)[0];
    saveKnowledge();
    print(`Eintrag gelöscht: "${removed.question}"`, "success");
  }

  function editEntry(rawIndex) {
    const index = Number(rawIndex) - 1;
    if (!Number.isInteger(index) || index < 0 || index >= knowledge.length) {
      print("Ungültige Nummer. Nutze zuerst 'wissen'.", "error");
      return;
    }
    const item = knowledge[index];
    learningQuestion = item.question;
    item._editingIndex = index;
    print(`Bisherige Frage: ${item.question}`, "system");
    print("Gib die neue Antwort ein. Um auch die Frage zu ändern, nutze den Lernmodus und lege einen neuen Eintrag an.");
    status.textContent = "EDITING: ANSWER";
    const originalSave = saveLearnedAnswer;
    saveLearnedAnswer = function(answer) {
      item.answer = answer.trim();
      delete item._editingIndex;
      saveKnowledge();
      learningQuestion = null;
      status.textContent = "SYSTEM READY";
      print("Eintrag aktualisiert.", "success");
      saveLearnedAnswer = originalSave;
    };
  }

  function process(raw) {
    const message = raw.trim();
    if (!message) return;

    print(`user@leaf:~$ ${message}`, "user");

    if (learningQuestion !== null) {
      if (status.textContent === "LEARNING MODE: QUESTION") {
        learningQuestion = message;
        status.textContent = "LEARNING MODE: ANSWER";
        print("What answer should I give to this question?", "leaf");
      } else {
        saveLearnedAnswer(message);
      }
      return;
    }

    const [command, ...rest] = message.split(/\s+/);
    const arg = rest.join(" ");
    const cmd = command.toLocaleLowerCase("de-DE");

    switch (cmd) {
      case "help":
        help();
        return;
      case "learn":
        teachStart();
        return;
      case "knowledge":
        showKnowledge();
        return;
      case "search":
        if (!arg) {
          print("Usage: search <term>", "error");
          return;
        }
        const matches = knowledge.filter(item =>
          normalize(item.question).includes(normalize(arg)) ||
          normalize(item.answer).includes(normalize(arg))
        );
        if (!matches.length) print("No matching entries found.");
        else matches.forEach((item, i) => {
          print(`${i + 1}. ${item.question}`, "success");
          print(`   ${item.answer}`);
        });
        return;
      case "delete":
        deleteEntry(arg);
        return;
      case "edit":
        editEntry(arg);
        return;
      case "clear":
      case "cls":
        output.replaceChildren();
        return;
      case "info":
        print("Leaf v0.2 – Local, example-based learning chatbot.", "heading");
        print("I store question-and-answer examples in your browser.");
        print("I am not yet a large language model and cannot think freely like ChatGPT.");
        print("Your entries are not automatically shared between devices.");
        return;
      case "exit":
        learningQuestion = null;
        status.textContent = "SYSTEM READY";
        print("Learning mode ended. You can keep chatting.");
        return;
    }

    const match = findKnowledge(message);
    if (match) {
      print(match.answer, "leaf");
      return;
    }

    print("Das weiß ich noch nicht.", "leaf");
    print("You can teach me using 'learn'.", "system");
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    const value = input.value;
    input.value = "";
    process(value);
    input.focus();
  });

  document.querySelector(".screen").addEventListener("click", event => {
    if (event.target !== input) input.focus();
  });

  updateStatus();
  print("System started successfully.", "success");
  print("I am Leaf. Type 'help' to get started.");
})();