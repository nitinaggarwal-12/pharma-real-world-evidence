# ❖ BioPharma RWI Hub Playbook Center

[![Version](https://img.shields.io/badge/Engine-v2.5--Live-0d9488?style=for-the-badge&logo=cpu-core)](https://github.com/nitinaggarwal-12/pharma-real-world-evidence)
[![Platform](https://img.shields.io/badge/OS-macOS-8b5cf6?style=for-the-badge&logo=apple)](https://github.com/nitinaggarwal-12/pharma-real-world-evidence)
[![FastAPI](https://img.shields.io/badge/FastAPI-v0.109-059669?style=for-the-badge&logo=fastapi)](https://github.com/nitinaggarwal-12/pharma-real-world-evidence)
[![Next.js](https://img.shields.io/badge/Next.js-v15.0-000000?style=for-the-badge&logo=nextdotjs)](https://github.com/nitinaggarwal-12/pharma-real-world-evidence)

An advanced multi-agent orchestrator designed to automate target trial emulations using real-world clinical databases (OMOP CDM). It incorporates rigorous causal inference models, external validity audits, mathematical differential privacy, and cryptographic ledger locks to deliver FDA submission-grade observational evidence.

---

## 🏛️ System Architecture & Workflow

The platform leverages a decoupled, sequential pipeline of specialized AI clinical agents to emulate a Randomized Controlled Trial (RCT) using Real-World Data (RWD).

```
[ Phase 1 ] CohortDefinitionAgent ➔ Translates natural protocols to OMOP SQL logic
      ↓
[ Phase 2 ] TrialGeneralizabilityAgent ➔ Audits G-Index & allocates sites
      ↓
[ Phase 3 ] RWEBiostatisticsAgent ➔ Runs DoubleML, IPTW & E-Value metrics
      ↓
[ Phase 4 ] PrivacyComplianceAgent ➔ Injects Laplace noise (Differential Privacy)
      ↓
[ Phase 5 ] ClinicalSynthesisAgent ➔ Locks protocol SHA-256 & compiles FDA CSR
```

---

## 🤖 Specialized Clinical Agents Directory

### 1. 📥 CohortDefinitionAgent (Phase 1: Semantic Resolution)
*   **Purpose**: Resolves unstructured clinical study criteria into standardized terminology concepts.
*   **Standards**: RxNorm, SNOMED-CT, ICD-10.
*   **Features**:
    *   Maps query terms to target database concept keys.
    *   Enforces washout periods (e.g. 365-day prior baseline observation).
    *   Runs OHDSI Database Quality Dashboard (DQD) validations.

### 2. 🌎 TrialGeneralizabilityAgent (Phase 2: External Validity)
*   **Purpose**: Audits representativeness between selected RWD cohorts and target RCT criteria.
*   **Metrics**:
    *   Calculates the strata-weighted **G-Index**.
    *   Detects demographic outliers.
    *   Suggests optimal healthcare sites via the **Geospatial Site Allocator**.

### 3. 🔬 RWEBiostatisticsAgent (Phase 3: Causal Inference)
*   **Purpose**: Adjusts for confounding bias using modern biostatistics.
*   **Methods**:
    *   Inverse Probability of Treatment Weighting (IPTW).
    *   Double Machine Learning (DoubleML) using orthogonalized estimation.
    *   Computes Cox Proportional Hazards and **E-Value Sensitivity thresholds**.

### 4. 🛡️ PrivacyComplianceAgent (Phase 4: Privacy & Safety)
*   **Purpose**: Guards against Patient Health Information (PHI) re-identification.
*   **Compliance**: HIPAA Safe Harbor, Darwin EU data transport guidelines.
*   **Techniques**:
    *   Calculates Laplacian differential privacy perturbation.
    *   Enforces k-anonymity validation constraints ($K \ge 15$).

### 5. 🏛️ ClinicalSynthesisAgent (Phase 5: Dossier Compilation)
*   **Purpose**: Locks trial parameters to prevent selective p-hacking and drafts submissions.
*   **Artifacts**:
    *   Pre-registers design fingerprints via **SHA-256 Ledger Locks**.
    *   Drafts publication-grade FDA Executive Briefings (ICH-E3 CSR template).
    *   Builds Health Technology Assessment (HTA) payor budget impact models.

---

## 🔬 Causal Mathematics Sandbox

### 📊 Representativeness Index (G-Index)
Quantifies demographic stratum overlaps:
$$G = 1 - \frac{1}{2}\sum_{i=1}^k |p_{\text{RWD}, i} - p_{\text{RCT}, i}|$$
*Values near $1.0$ indicate perfect alignment, minimizing selection bias.*

### ⚖️ Inverse Probability Weighting (IPTW)
Balances treatment and control cohorts:
$$w_i = \frac{Z_i}{e_i} + \frac{1 - Z_i}{1 - e_i}$$
*Z_i represents treatment status, e_i is the estimated propensity score.*

### 📈 E-Value Confounding Audit
Computes required strength of unmeasured confounders to nullify observed effect:
$$\text{E-Value} = RR + \sqrt{RR(RR - 1)}$$

---

## 🔒 Security, Ledger & Privacy Controls

*   **Epsilon ($\epsilon$) Differential Privacy**: Adjusts Laplace noise variance to sanitize query results.
    $$\text{Noise} \sim \text{Laplace}\left(0, \frac{\text{Sensitivity}}{\epsilon}\right)$$
*   **SHA-256 Protocol Ledger Lock**: Prevents post-hoc protocol alterations. It registers a secure hash profile to a ledger before pipeline execution:
    $$\text{Hash} = \text{SHA256}(\text{Protocol Name} + \text{Stats Setup} + \text{Timestamp})$$

---

## 💻 Tech Stack & Projects

*   **FastAPI Backend**: Located under `/app`. Serves the orchestration APIs and databases.
*   **Next.js Frontend**: Located under `/frontend`. Built with TypeScript, TailwindCSS, and Outfit typography.
*   **Playbook Center**: Located under `/app/docs`. Served statically at `http://127.0.0.1:8082/docs/playbook.html`, containing the interactive sandboxes and Playbook Q&A Chatbot.

---

## 🚀 Installation & Local Development

### 1. Prerequisites
*   Python 3.10+
*   Node.js 18+

### 2. Launch FastAPI Backend Server
```bash
# From repository root
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --port 8082
```
*Served at: `http://127.0.0.1:8082`*

### 3. Launch Next.js UI Frontend
```bash
# Navigate to frontend
cd frontend
npm install
npm run dev -- --port 3082
```
*Served at: `http://localhost:3082`*

### 4. Open Playbook & Sandbox Guide
Access the static live dashboard center directly via your browser:
*   👉 **[http://127.0.0.1:8082/docs/playbook.html](http://127.0.0.1:8082/docs/playbook.html)**

---

*Manufactured by Advanced Agentic Coding for BioPharma RWI.*
