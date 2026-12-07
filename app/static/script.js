// Empty string means "same server that served this page" (your FastAPI app).
const API_URL = "";

const form = document.getElementById("riskForm");
const submitBtn = document.getElementById("submitBtn");
const result = document.getElementById("result");

// ---------- 1. Check if the API is running ----------
async function checkHealth() {
  const status = document.getElementById("apiStatus");
  try {
    const res = await fetch(`${API_URL}/health`);
    if (!res.ok) throw new Error();
    status.textContent = "API is online";
    status.className = "status online";
  } catch {
    status.textContent = "API is offline. Start your FastAPI server.";
    status.className = "status offline";
  }
}

// ---------- 2. Loan percent income ----------
// Worked out from the amount and income, so the two always match.
function getRatio() {
  const income = Number(form.elements.person_income.value);
  const amount = Number(form.elements.loan_amnt.value);
  return income > 0 && amount > 0 ? amount / income : 0;
}

function updateRatio() {
  const ratio = getRatio();
  form.elements.loan_percent_income.value = ratio ? ratio.toFixed(2) : "";
  showError(
    "loan_percent_income",
    ratio > 1 ? "Loan amount cannot be more than income." : ""
  );
}

// ---------- 3. Validation (same rules as user_input.py) ----------
function showError(name, message) {
  const label = form.elements[name].closest("label");
  label.querySelector(".error").textContent = message;
  label.classList.remove("invalid");
  if (message) {
    void label.offsetWidth; // restarts the shake animation
    label.classList.add("invalid");
  }
}

function validate() {
  let valid = true;
  const fields = form.querySelectorAll('input[type="number"], select');

  fields.forEach((field) => {
    let message = "";
    if (field.validity.badInput) message = "Enter a number.";
    else if (field.validity.valueMissing) message = "This field is required.";
    else if (field.validity.rangeUnderflow) message = `Must be at least ${field.min}.`;
    else if (field.validity.rangeOverflow) message = `Must be at most ${field.max}.`;
    else if (field.validity.stepMismatch) message = "Enter a whole number.";
    showError(field.name, message);
    if (message) valid = false;
  });

  const age = Number(form.elements.person_age.value);
  const emp = form.elements.person_emp_length.value;
  const hist = form.elements.cb_person_cred_hist_length.value;

  if (age >= 18 && emp !== "" && Number(emp) > age - 14) {
    showError("person_emp_length", `At age ${age}, the maximum is ${age - 14}.`);
    valid = false;
  }
  if (age >= 18 && hist !== "" && Number(hist) > age - 16) {
    showError("cb_person_cred_hist_length", `At age ${age}, the maximum is ${age - 16}.`);
    valid = false;
  }

  updateRatio();
  if (getRatio() > 1) valid = false;

  return valid;
}

// ---------- 4. Collect the data in the format the API expects ----------
function getData() {
  const data = Object.fromEntries(new FormData(form));
  const numberFields = [
    "person_age", "person_income", "person_emp_length",
    "loan_amnt", "loan_int_rate", "cb_person_cred_hist_length",
  ];
  numberFields.forEach((name) => (data[name] = Number(data[name])));
  data.loan_percent_income = Number(getRatio().toFixed(2));
  return data;
}

// ---------- 5. Show the result ----------
let animationId;

function setGauge(probability) {
  document.getElementById("gaugeFill").style.strokeDashoffset = 100 - probability * 100;
  document.getElementById("needle").style.transform = `rotate(${probability * 180}deg)`;
}

function countUp(target) {
  const output = document.getElementById("probability");
  const start = performance.now();
  cancelAnimationFrame(animationId);

  function step(now) {
    const progress = Math.min((now - start) / 1200, 1);
    output.textContent = `${(target * progress * 100).toFixed(1)}%`;
    if (progress < 1) animationId = requestAnimationFrame(step);
  }
  animationId = requestAnimationFrame(step);
}

const LABELS = {
  person_age: "Age",
  person_income: "Yearly income",
  person_home_ownership: "Home ownership",
  person_emp_length: "Years employed",
  loan_intent: "Loan purpose",
  loan_grade: "Loan grade",
  loan_amnt: "Loan amount",
  loan_int_rate: "Interest rate",
  loan_percent_income: "Loan percent income",
  cb_person_default_on_file: "Default on file",
  cb_person_cred_hist_length: "Credit history",
};

function showFactors(factors = []) {
  const items = factors.map(({ feature, impact }) => {
    const item = document.createElement("li");
    const name = document.createElement("span");
    const effect = document.createElement("span");
    name.textContent = LABELS[feature] || feature;
    effect.textContent = impact > 0 ? "▲ raises risk" : "▼ lowers risk";
    effect.className = impact > 0 ? "up" : "down";
    item.append(name, effect);
    return item;
  });
  document.getElementById("factors").replaceChildren(...items);
}

function showResult(res) {
  const high = res.default_prediction === 1;
  result.className = "";
  void result.offsetWidth;
  result.className = `pop ${high ? "high" : "low"}`;

  setGauge(res.default_probability);
  countUp(res.default_probability);

  const mark = document.getElementById("thresholdMark");
  mark.style.transform = `rotate(${res.threshold * 180}deg)`;
  mark.style.opacity = 1;

  document.getElementById("verdict").textContent = res.result;
  document.getElementById("detail").textContent =
    `Chance of default shown above.\nHigh risk starts at ${(res.threshold * 100).toFixed(1)}% (the line on the gauge).`;

  showFactors(res.factors);

  result.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function resetResult(verdict = "No check run yet.", detail = 'Fill in the form and press "Check risk".') {
  cancelAnimationFrame(animationId);
  result.className = "";
  setGauge(0);
  showFactors([]);
  document.getElementById("thresholdMark").style.opacity = 0;
  document.getElementById("probability").textContent = "--";
  document.getElementById("verdict").textContent = verdict;
  document.getElementById("detail").textContent = detail;
}

// Turns FastAPI error responses into readable text
function readError(body, status) {
  if (Array.isArray(body.detail)) {
    return body.detail
      .map((e) => {
        const field = e.loc[e.loc.length - 1];
        const msg = e.msg.replace("Value error, ", "");
        return field === "body" ? msg : `${LABELS[field] || field}: ${msg}`;
      })
      .join("\n");
  }
  return body.detail || `Server returned error ${status}.`;
}

// ---------- 6. Events ----------
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!validate()) return;

  submitBtn.disabled = true;
  submitBtn.classList.add("loading");
  submitBtn.textContent = "Checking";

  try {
    const res = await fetch(`${API_URL}/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(getData()),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(readError(body, res.status));
    showResult(body);
  } catch (error) {
    const message = error instanceof TypeError
      ? "Could not reach the API. Make sure the server is running."
      : error.message;
    resetResult("Check failed", message);
  } finally {
    submitBtn.disabled = false;
    submitBtn.classList.remove("loading");
    submitBtn.textContent = "Check risk";
  }
});

form.addEventListener("input", (event) => {
  showError(event.target.name, "");
  updateRatio();
});

form.addEventListener("reset", () => {
  setTimeout(() => {
    form.querySelectorAll(".invalid").forEach((el) => el.classList.remove("invalid"));
    form.querySelectorAll(".error").forEach((el) => (el.textContent = ""));
    updateRatio();
    resetResult();
  });
});

document.getElementById("sampleBtn").addEventListener("click", () => {
  form.reset();
  const sample = {
    person_age: 30, person_income: 55000, person_emp_length: 5,
    person_home_ownership: "RENT", loan_amnt: 10000, loan_int_rate: 11.5,
    loan_intent: "EDUCATION", loan_grade: "B",
    cb_person_cred_hist_length: 6, cb_person_default_on_file: "N",
  };
  // wait for the reset above to finish first
  setTimeout(() => {
    for (const [name, value] of Object.entries(sample)) {
      form.elements[name].value = value;
    }
    updateRatio();
  });
});

checkHealth();
