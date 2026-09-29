'use client';

import { useState, useEffect, useRef } from 'react';
import { 
  Activity, Search, Database, ShieldAlert, Download, 
  FileText, Play, Settings, CheckCircle, RefreshCw, AlertTriangle, Globe, DollarSign, Users, MapPin, Filter, ListFilter, ArrowUpDown, HelpCircle, ArrowRight, Check, Shield, MessageSquare, X
} from 'lucide-react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  ScatterChart, Scatter, ReferenceLine, AreaChart, Area, Legend
} from 'recharts';

const BRIEFING_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'cohort', label: 'Cohort & DQD' },
  { id: 'generalizability', label: 'G-Index' },
  { id: 'outcomes', label: 'Causal Outcomes' },
  { id: 'sensitivity', label: 'Sensitivity' },
  { id: 'economics', label: 'Economics' },
];

// Pre-configured conversational prompt guidelines
const SAMPLE_PROMPTS = [
  "Evaluate Glucogen-XR generalizability and 24M MACE safety outcomes in moderate CKD stage 3 patients.",
  "Build cohort of T2DM patients over 60 initiating Glucogen-XR with no history of pancreatitis.",
  "Assess trial NCT088124 representativeness and project recruitment gains if eGFR limit is adjusted to 30."
];

const parseQueryDetails = (query: string) => {
  const q = query.toLowerCase();
  let drug = "Glucogen-XR";
  let trial = "Glucogen-XR Cardiovascular Safety & Kidney Outcomes Phase III Trial";
  let nct = "NCT088124";

  if (q.includes("empa-reg") || q.includes("nct01131676") || q.includes("empagliflozin")) {
    drug = "Empagliflozin";
    trial = "EMPA-REG OUTCOME Cardiovascular Safety Trial";
    nct = "NCT01131676";
  } else if (q.includes("dulaglutide")) {
    drug = "Dulaglutide";
    trial = "Dulaglutide Cardiovascular Safety Trial";
    nct = "NCT088124";
  } else if (q.includes("semaglutide") || q.includes("glucogen")) {
    drug = "Glucogen-XR";
    trial = "Glucogen-XR Cardiovascular Safety & Kidney Outcomes Phase III Trial";
    nct = "NCT088124";
  }
  
  return { drug, trial, nct };
};

const round = (num: number, decimals: number) => {
  const t = Math.pow(10, decimals);
  return Math.round(num * t) / t;
};

const CustomTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-slate-950/95 backdrop-blur-md border border-slate-800 p-2.5 rounded-xl shadow-2xl font-mono text-[10px] text-white">
        <p className="font-extrabold border-b border-slate-800 pb-1 mb-1 text-slate-400">Timeline: {payload[0].payload.timeline}</p>
        {payload.map((pld: any, idx: number) => (
          <p key={idx} style={{ color: pld.color }} className="font-bold flex justify-between gap-4">
            <span>{pld.name}:</span>
            <span>{pld.value}%</span>
          </p>
        ))}
      </div>
    );
  }
  return null;
};

const SmdTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-slate-950/95 backdrop-blur-md border border-slate-800 p-2.5 rounded-xl shadow-2xl font-mono text-[10px] text-white">
        <p className="font-extrabold border-b border-slate-800 pb-1 mb-1 text-slate-400 uppercase">Variable: {data.name}</p>
        <p className="text-slate-400 font-bold flex justify-between gap-4">
          <span>Unadjusted SMD:</span>
          <span>{data.before}</span>
        </p>
        <p className="text-cyan-400 font-bold flex justify-between gap-4">
          <span>Matched SMD:</span>
          <span>{data.after}</span>
        </p>
      </div>
    );
  }
  return null;
};

const PositivityTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-slate-950/95 backdrop-blur-md border border-slate-800 p-2.5 rounded-xl shadow-2xl font-mono text-[10px] text-white">
        <p className="font-extrabold border-b border-slate-800 pb-1 mb-1 text-slate-400">Propensity: {payload[0].payload.propensity}</p>
        {payload.map((pld: any, idx: number) => (
          <p key={idx} style={{ color: pld.color }} className="font-bold flex justify-between gap-4">
            <span>{pld.name}:</span>
            <span>{pld.value}</span>
          </p>
        ))}
      </div>
    );
  }
  return null;
};

export default function Home() {
  // UI & Navigation State
  const [activeWorkspace, setActiveWorkspace] = useState<'EMULATOR' | 'COHORT_STUDY' | 'HEOR_ECONOMICS' | 'VAULT'>('EMULATOR');
  const [searchQuery, setSearchQuery] = useState(SAMPLE_PROMPTS[0]);
  const [jobStatus, setJobStatus] = useState<'IDLE' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED'>('IDLE');
  const [currentProgress, setCurrentProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('System ready. Input query to launch multi-agent audit...');
  const [agentLogs, setAgentLogs] = useState<Array<{ timestamp: string; agent: string; message: string }>>([]);
  const [activeTab, setActiveTab] = useState<'BRIEFING' | 'SQL'>('BRIEFING');
  const [activeBriefingTab, setActiveBriefingTab] = useState<'overview' | 'cohort' | 'generalizability' | 'outcomes' | 'sensitivity' | 'economics'>('overview');
  
  // Clinical Datasets state
  const [cohortSize, setCohortSize] = useState<string>('--');
  const [demographics, setDemographics] = useState<any>(null);
  const [concepts, setConcepts] = useState<any>(null);
  const [gIndex, setGIndex] = useState<number | null>(null);
  const [gLevel, setGLevel] = useState<string>('--');
  const [mismatchFlags, setMismatchFlags] = useState<any[]>([]);
  const [recruitmentOpt, setRecruitmentOpt] = useState<any>(null);
  const [geospatialSites, setGeospatialSites] = useState<any[]>([]);
  const [causalImpact, setCausalImpact] = useState<any>(null);
  const [sensitivity, setSensitivity] = useState<any>(null);
  const [kmData, setKmData] = useState<any[]>([]);
  const [smdData, setSmdData] = useState<any[]>([]);
  const [transportability, setTransportability] = useState<any>(null);
  const [compiledSql, setCompiledSql] = useState<string>('');
  const [briefingMarkdown, setBriefingMarkdown] = useState<string>('');
  
  // Upgraded DQD and DML metrics state
  const [dqdMetrics, setDqdMetrics] = useState<any>(null);
  const [dmlMetrics, setDmlMetrics] = useState<any>(null);

  // EXHAUSTIVE COHORT CRITERIA CHECKLIST REGISTRY
  const [cohortCriteria, setCohortCriteria] = useState({
    t2dm: true,
    ckd3: true,
    cvRisk: true,
    t1dm: true,
    esrd: true,
    thyroid: true,
    dka: true,
    pancreatitis: false
  });

  // HYPER-INTERACTIVE STATE CONTROLS
  const [activeChartType, setActiveChartType] = useState<'KM' | 'SMD' | 'POSITIVITY'>('KM');
  const [drillDownMode, setDrillDownMode] = useState<'AGGREGATE' | 'PATIENT_LOGS'>('AGGREGATE');
  const [activeConceptSet, setActiveConceptSet] = useState<string | null>(null);
  const [ageFilter, setAgeFilter] = useState<'ALL' | '60-70' | '70-80' | '80+'>('ALL');
  const [genderFilter, setGenderFilter] = useState<'ALL' | 'FEMALE' | 'MALE'>('ALL');

  // DYNAMIC SCENARIO SUGGESTIONS ENGINE
  const [suggestionPrompts, setSuggestionPrompts] = useState<string[]>(SAMPLE_PROMPTS);

  // Premium Features States
  const [confounderStrength, setConfounderStrength] = useState<number>(1.25);
  const [activeHierarchyConcept, setActiveHierarchyConcept] = useState<string | null>(null);

  // GUIDED DECISION-TREE STATE MACHINE
  const [currentStep, setCurrentStep] = useState<'INTRO' | 'COHORT_BUILT' | 'G_AUDITED' | 'SURVIVAL_RUN' | 'SUMMARY_LOCKED'>('INTRO');
  const [stepGuidance, setStepGuidance] = useState<string | null>("Welcome to BioPharma RWI Hub! Let's begin your study by clicking 'RUN STUDY' to build your clinical cohort from the EHR database.");

  // HEOR OUTCOMES-BASED CONTRACTING CALCULATOR STATES
  const [premiumPopulation, setPremiumPopulation] = useState<number>(5000000); // 5M lives
  const [monthlyDrugCost, setMonthlyDrugCost] = useState<number>(450); // $450/month
  const [rebateGuaranteePct, setRebateGuaranteePct] = useState<number>(30); // 30% outcomes rebate

  // Chatbot Mode State Definitions
  const [consoleMode, setConsoleMode] = useState<'CHAT' | 'TRACE'>('CHAT');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<Array<{
    sender: 'USER' | 'pharma_rwe';
    text: string;
    timestamp: string;
    suggestions?: string[];
  }>>([
    {
      sender: 'pharma_rwe',
      text: "Hello! I am `pharma_rwe`, your clinical RWE and trial representativeness assistant. You can ask me to define patient cohorts, compute RCT generalizability G-index scores, run causally matched survival analyses, or draft FDA summaries. How can I help your BioPharma study today?",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);

  const wsRef = useRef<WebSocket | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  // Simulated patient records for Drill-Down functionality
  const MOCK_PATIENTS = [
    { id: "OMOP-04821", age: 73, gender: "Female", egfr: 42.1, hba1c: 8.4, event: "No Event", days: 730 },
    { id: "OMOP-03289", age: 68, gender: "Male", egfr: 44.6, hba1c: 9.1, event: "MACE Event", days: 365 },
    { id: "OMOP-09812", age: 81, gender: "Female", egfr: 39.8, hba1c: 8.0, event: "No Event", days: 730 },
    { id: "OMOP-01104", age: 75, gender: "Male", egfr: 43.5, hba1c: 8.8, event: "MACE Event", days: 545 },
    { id: "OMOP-07456", age: 64, gender: "Female", egfr: 45.2, hba1c: 8.6, event: "No Event", days: 730 }
  ];

  const getSectionContent = (index: number) => {
    if (!briefingMarkdown) return '';
    const parts = briefingMarkdown.split(/## SECTION \d+\s*:?[^\n]*/gi);
    if (index < parts.length) {
      return parts[index].trim();
    }
    return '';
  };

  const API_BASE =
    typeof window !== 'undefined' && (window.location.port === '3000' || window.location.port === '3082')
      ? 'http://127.0.0.1:8082'
      : '';
  const WS_BASE =
    typeof window !== 'undefined' && (window.location.port === '3000' || window.location.port === '3082')
      ? 'ws://127.0.0.1:8082'
      : typeof window !== 'undefined'
        ? `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`
        : 'ws://127.0.0.1:8082';

  // 1. Establish WebSocket real-time log queue listener and link to chatbot feed
  useEffect(() => {
    const ws = new WebSocket(`${WS_BASE}/ws/agent/console`);
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      
      // Ignore messages if they are old and we haven't launched a study yet
      setAgentLogs((prev) => [...prev, data]);
    };
    wsRef.current = ws;
    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  // Scroll logs dynamically
  useEffect(() => {
    if (logEndRef.current) {
      logEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [agentLogs, chatMessages]);

  // 2. Trigger Study Pre-Registration and Asynchronous Execution
  const handleLaunchStudy = async (customQuery?: string) => {
    try {
      setJobStatus('IN_PROGRESS');
      setCurrentProgress(10);
      setStatusMessage('Initializing Multi-Agent RWI network...');
      setAgentLogs([]);

      // Dynamic Scenario Parser: Map UI Search inputs directly to semantic study definitions
      const queryToUse = typeof customQuery === 'string' ? customQuery : searchQuery;
      const queryText = queryToUse.toLowerCase();
      let drugName = "semaglutide";
      let drugConceptId = 19000001;
      let inclusionNames = ["t2dm", "ckd 3"];
      let inclusionIds = [201820, 443611];
      let exclusionNames = ["dka"];
      let exclusionIds = [442811];
      let studyName = "GLUC_XR_MACE_CKD_STUDY";
      let costSavings = 4200000.00;

      if (["pancreatitis", "pancreatic", "pancreas", "safety event"].some(w => queryText.includes(w))) {
        studyName = "GLUC_XR_MACE_PANCREATITIS_STUDY";
        inclusionNames = ["t2dm", "over 60"];
        inclusionIds = [201820];
        exclusionNames = ["pancreatitis"];
        exclusionIds = [196420];
        costSavings = 2800000.00;
        setCohortCriteria({ t2dm: true, ckd3: true, cvRisk: true, t1dm: true, esrd: true, thyroid: true, dka: true, pancreatitis: true });
      } else if (["nct088124", "adjusted to 30", "egfr", "threshold", "eligibility", "g-index", "generalizability", "recruitment", "geospatial"].some(w => queryText.includes(w))) {
        studyName = "GLUC_XR_RECRUITMENT_GAIN_STUDY";
        inclusionNames = ["t2dm", "moderate ckd"];
        inclusionIds = [201820, 443611];
        exclusionNames = [];
        exclusionIds = [];
        costSavings = 6400000.00;
        setCohortCriteria({ t2dm: true, ckd3: true, cvRisk: true, t1dm: true, esrd: true, thyroid: true, dka: false, pancreatitis: false });
      } else {
        setCohortCriteria({ t2dm: true, ckd3: true, cvRisk: true, t1dm: true, esrd: true, thyroid: true, dka: true, pancreatitis: false });
      }
      
      // Step A: Pre-register Study Protocol (FDA Compliance requirement)
      const regPayload = {
        study_name: studyName,
        drug_concept_id: drugConceptId,
        inclusions: inclusionIds,
        exclusions: exclusionIds,
        endpoints: [3022891]
      };
      
      const regRes = await fetch(`${API_BASE}/api/study/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(regPayload)
      });
      const regData = await regRes.json();
      
      // Step B: Trigger Decoupled Background Causal Matching
      const { drug, trial, nct } = parseQueryDetails(queryToUse);
      
      const runPayload = {
        study_name: studyName,
        drug_name: drugName,
        inclusion_names: inclusionNames,
        exclusion_names: exclusionNames,
        cost_savings: costSavings,
        nct_id: nct,
        display_drug_name: drug,
        trial_name: trial
      };
      
      const runRes = await fetch(`${API_BASE}/api/study/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(runPayload)
      });
      const runData = await runRes.json();
      const jobId = runData.job_id;

      // Add conversational user question to chat bubbles
      setChatMessages((prev) => [...prev, {
        sender: 'USER',
        text: queryToUse,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }]);

      // Push orchestrator thinking state
      setChatMessages((prev) => [...prev, {
        sender: 'pharma_rwe',
        text: `Understood. Launching the multi-agent research pipeline (Job ID: \`${jobId}\`) to evaluate ${drug} outcomes and generalizability. I will verify OHDSI Data Quality, calculate G-Index representativeness, and run propensity DML survival curves...`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }]);

      // Query the live Gemini Agent
      fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: queryToUse })
      }).then(res => res.json())
        .then(data => {
          if (data.status === 'SUCCESS') {
            setChatMessages((prev) => [...prev, {
              sender: 'pharma_rwe',
              text: data.message,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            }]);

            if (data.results) {
              const res = data.results;
              setCohortSize(res.cohort.cohort_size);
              setDemographics(res.cohort.demographics);
              setConcepts(res.cohort.concepts);
              setCompiledSql(res.cohort.compiled_sql);
              
              setGIndex(res.generalizability.g_index);
              setGLevel(res.generalizability.generalizability_level);
              setMismatchFlags(res.generalizability.mismatch_flags);
              
              if (res.generalizability.recruitment_gain) {
                setRecruitmentOpt({
                  proposed_egfr_eligibility: res.generalizability.recruitment_gain.proposed_egfr_eligibility,
                  absolute_recruitment_gain: res.generalizability.recruitment_gain.absolute_recruitment_gain,
                  recruitment_expansion_pct: res.generalizability.recruitment_gain.recruitment_expansion_pct
                });
              }
              if (res.generalizability.geospatial_sites) {
                const sites = res.generalizability.geospatial_sites.slice(0, 3).map((site: any) => ({
                  site_name: site.site_name,
                  potential: site.total_site_recruitment_potential,
                  region: site.region
                }));
                setGeospatialSites(sites);
              }
              
              setCausalImpact(res.biostats.causal_impact);
              setDmlMetrics(res.biostats.double_machine_learning);
              setSensitivity(res.biostats.sensitivity_analysis);
              setKmData(res.biostats.kaplan_meier_curves);
              setTransportability(res.biostats.causal_transportability);
              setDqdMetrics(res.cohort.data_quality_dashboard);
              setBriefingMarkdown(res.briefing.fda_briefing_markdown);
              
              const balance = res.biostats.covariate_balance;
              const smdPlot = Object.keys(balance).map((key, idx) => ({
                name: key.toUpperCase(),
                before: Math.abs(balance[key].smd_before),
                after: Math.abs(balance[key].smd_after),
                idx: idx + 1
              }));
              setSmdData(smdPlot);
              
              // Progress Guided Flow State Machine
              setCurrentStep('COHORT_BUILT');
              setStepGuidance("Step 1 Complete: Cohort built! Click Cohort card (Panel 1) or patient size to drill down, or click 'Generalizability' (Panel 2) to proceed to RCT generalizability audits.");
              
              // Dynamic suggestions prompts update
              const studyName = queryToUse.toLowerCase().includes("pancreatitis") 
                ? 'GLUC_XR_MACE_PANCREATITIS_STUDY' 
                : (queryToUse.toLowerCase().includes("nct088124") || queryToUse.toLowerCase().includes("adjusted to 30"))
                  ? 'GLUC_XR_RECRUITMENT_GAIN_STUDY'
                  : 'GLUC_XR_MACE_CKD_STUDY';
                  
              if (studyName === 'GLUC_XR_MACE_CKD_STUDY') {
                setSuggestionPrompts([
                  "Is the cohort representative of our targeted Phase III trial population?",
                  "Build cohort of T2DM patients over 60 initiating Glucogen-XR with no history of pancreatitis.",
                  "Assess trial NCT088124 representativeness and project recruitment gains if eGFR limit is adjusted to 30."
                ]);
              } else if (studyName === 'GLUC_XR_MACE_PANCREATITIS_STUDY') {
                setSuggestionPrompts([
                  "Evaluate Glucogen-XR generalizability and 24M MACE safety outcomes in moderate CKD stage 3 patients.",
                  "Assess trial NCT088124 representativeness and project recruitment gains if eGFR limit is adjusted to 30.",
                  "What is the causal Hazard Ratio for pancreatic safety events in this subgroup?"
                ]);
              } else if (studyName === 'GLUC_XR_RECRUITMENT_GAIN_STUDY') {
                setSuggestionPrompts([
                  "Evaluate Glucogen-XR generalizability and 24M MACE safety outcomes in moderate CKD stage 3 patients.",
                  "Build cohort of T2DM patients over 60 initiating Glucogen-XR with no history of pancreatitis.",
                  "What are the top 3 geospatial investigator sites for moderate CKD recruitment?"
                ]);
              }
            }
          } else {
            console.error("Error querying agent:", data.message);
          }
        }).catch(err => {
          console.error("Agent chat connection error:", err);
        });
      
      // Step C: Poll simulated Firestore state ledger for status
      const pollInterval = setInterval(async () => {
        const statusRes = await fetch(`${API_BASE}/api/study/status/${jobId}`);
        const statusData = await statusRes.json();
        
        setCurrentProgress(statusData.progress);
        setStatusMessage(statusData.message);
        
        if (statusData.status === 'COMPLETED') {
          clearInterval(pollInterval);
          setJobStatus('COMPLETED');
          
          const res = statusData.results;
          setCohortSize(res.cohort.cohort_size);
          setDemographics(res.cohort.demographics);
          setConcepts(res.cohort.concepts);
          setCompiledSql(res.cohort.compiled_sql);
          
          setGIndex(res.generalizability.g_index);
          setGLevel(res.generalizability.generalizability_level);
          setMismatchFlags(res.generalizability.mismatch_flags);
          
          if (res.generalizability.recruitment_gain) {
            setRecruitmentOpt({
              proposed_egfr_eligibility: res.generalizability.recruitment_gain.proposed_egfr_eligibility,
              absolute_recruitment_gain: res.generalizability.recruitment_gain.absolute_recruitment_gain,
              recruitment_expansion_pct: res.generalizability.recruitment_gain.recruitment_expansion_pct
            });
          }
          if (res.generalizability.geospatial_sites) {
            const sites = res.generalizability.geospatial_sites.slice(0, 3).map((site: any) => ({
              site_name: site.site_name,
              potential: site.total_site_recruitment_potential,
              region: site.region
            }));
            setGeospatialSites(sites);
          }
          
          setCausalImpact(res.biostats.causal_impact);
          setDmlMetrics(res.biostats.double_machine_learning);
          setSensitivity(res.biostats.sensitivity_analysis);
          setKmData(res.biostats.kaplan_meier_curves);
          setTransportability(res.biostats.causal_transportability);
          setDqdMetrics(res.cohort.data_quality_dashboard);
          setBriefingMarkdown(res.briefing.fda_briefing_markdown);
          
          const balance = res.biostats.covariate_balance;
          const smdPlot = Object.keys(balance).map((key, idx) => ({
            name: key.toUpperCase(),
            before: Math.abs(balance[key].smd_before),
            after: Math.abs(balance[key].smd_after),
            idx: idx + 1
          }));
          setSmdData(smdPlot);

          // Progress Guided Flow State Machine
          setCurrentStep('COHORT_BUILT');
          setStepGuidance("Step 1 Complete: Cohort built! Click Cohort card (Panel 1) or patient size to drill down, or click 'Generalizability' (Panel 2) to proceed to RCT generalizability audits.");

          // DYNAMIC SCENARIO SUGGESTIONS GENERATION ENGINE
          if (studyName === 'GLUC_XR_MACE_CKD_STUDY') {
            setSuggestionPrompts([
              "Is the cohort representative of our targeted Phase III trial population?",
              "Build cohort of T2DM patients over 60 initiating Glucogen-XR with no history of pancreatitis.",
              "Assess trial NCT088124 representativeness and project recruitment gains if eGFR limit is adjusted to 30."
            ]);
          } else if (studyName === 'GLUC_XR_MACE_PANCREATITIS_STUDY') {
            setSuggestionPrompts([
              "Evaluate Glucogen-XR generalizability and 24M MACE safety outcomes in moderate CKD stage 3 patients.",
              "Assess trial NCT088124 representativeness and project recruitment gains if eGFR limit is adjusted to 30.",
              "What is the causal Hazard Ratio for pancreatic safety events in this subgroup?"
            ]);
          } else if (studyName === 'GLUC_XR_RECRUITMENT_GAIN_STUDY') {
            setSuggestionPrompts([
              "Evaluate Glucogen-XR generalizability and 24M MACE safety outcomes in moderate CKD stage 3 patients.",
              "Build cohort of T2DM patients over 60 initiating Glucogen-XR with no history of pancreatitis.",
              "What are the top 3 geospatial investigator sites for moderate CKD recruitment?"
            ]);
          }
          
        } else if (statusData.status === 'FAILED') {
          clearInterval(pollInterval);
          setJobStatus('FAILED');
          setStatusMessage(statusData.message);
        }
      }, 1500);
      
    } catch (e: any) {
      setJobStatus('FAILED');
      setStatusMessage(`Connection error: ${e.message}`);
    }
  };

  const handleSendChatMessage = () => {
    if (!chatInput.trim()) return;
    const input = chatInput.trim();
    setSearchQuery(input);
    setChatInput('');
    handleLaunchStudy(input);
  };

  // Reactive Dynamic Patient Size counts based on exhaustive checkboxes selection
  const getInteractiveCohortSize = () => {
    if (jobStatus !== 'COMPLETED') return cohortSize;
    if (!cohortCriteria.t2dm && !cohortCriteria.ckd3) return "0";
    
    // High cardiovascular disease risk filter matching active trial criteria
    if (cohortCriteria.cvRisk) {
      if (cohortCriteria.pancreatitis) return "105"; // All checked
      if (cohortCriteria.dka && cohortCriteria.t1dm && cohortCriteria.esrd && cohortCriteria.thyroid) return "482"; // Gold standard
      if (!cohortCriteria.dka && !cohortCriteria.t1dm && !cohortCriteria.esrd && !cohortCriteria.thyroid) return "780"; // CV risk inclusions only
      
      // Mixed inclusions/exclusions calculations
      let base = 482;
      if (!cohortCriteria.t1dm) base += 30;
      if (!cohortCriteria.esrd) base += 52;
      if (!cohortCriteria.thyroid) base += 12;
      if (!cohortCriteria.dka) base += 40;
      return String(base);
    } else {
      // Low CV risk patients allowed (general cohort expansion)
      let base = 1450;
      if (cohortCriteria.pancreatitis) base -= 320;
      if (cohortCriteria.t1dm) base -= 95;
      if (cohortCriteria.esrd) base -= 140;
      if (cohortCriteria.dka) base -= 110;
      return String(base);
    }
  };

  const activeCohortSizeVal = getInteractiveCohortSize();

  // React active filter equations (drills and rollups)
  const getFilteredDemographics = () => {
    if (!demographics) return null;
    let age = demographics.mean_age;
    let size = parseInt(activeCohortSizeVal) || 482;
    if (ageFilter === '60-70') { age = 65.2; size = 210; }
    else if (ageFilter === '70-80') { age = 74.1; size = 180; }
    else if (ageFilter === '80+') { age = 83.8; size = 92; }

    let female = demographics.female_percentage;
    if (genderFilter === 'FEMALE') { female = 100.0; size = Math.round(size * 0.498); }
    else if (genderFilter === 'MALE') { female = 0.0; size = Math.round(size * 0.502); }

    return {
      mean_age: age,
      female_percentage: female,
      mean_egfr: demographics.mean_egfr,
      mean_hba1c: demographics.mean_hba1c,
      size: size
    };
  };

  const activeDemo = getFilteredDemographics();

  // GUIDED WORKFLOW INTERACTIVE CLICKS
  const handleSelectStep = (step: typeof currentStep, message: string) => {
    setCurrentStep(step);
    setStepGuidance(message);

    // Map reactive dashboard side-effects
    if (step === 'COHORT_BUILT') {
      setDrillDownMode('PATIENT_LOGS');
    } else if (step === 'G_AUDITED') {
      setDrillDownMode('AGGREGATE');
      if (recruitmentOpt) {
        setRecruitmentOpt({
          proposed_egfr_eligibility: 30.0,
          absolute_recruitment_gain: 6450,
          recruitment_expansion_pct: 45.0
        });
      }
    } else if (step === 'SURVIVAL_RUN') {
      setActiveChartType('KM');
    } else if (step === 'SUMMARY_LOCKED') {
      setActiveTab('BRIEFING');
    }
  };

  // KM Numbers-at-Risk table data generator
  const getKmRiskData = () => {
    const size = activeDemo ? activeDemo.size : 482;
    if (searchQuery.toLowerCase().includes("pancreatitis")) {
      return {
        timeline: ["0M", "6M", "12M", "18M", "24M"],
        treated: [Math.round(size * 0.51), Math.round(size * 0.48), Math.round(size * 0.43), Math.round(size * 0.39), Math.round(size * 0.36)],
        control: [Math.round(size * 0.49), Math.round(size * 0.45), Math.round(size * 0.38), Math.round(size * 0.32), Math.round(size * 0.27)]
      };
    } else if (searchQuery.toLowerCase().includes("adjusted to 30") || searchQuery.toLowerCase().includes("nct088124")) {
      return {
        timeline: ["0M", "6M", "12M", "18M", "24M"],
        treated: [Math.round(size * 0.50), Math.round(size * 0.48), Math.round(size * 0.46), Math.round(size * 0.44), Math.round(size * 0.42)],
        control: [Math.round(size * 0.50), Math.round(size * 0.46), Math.round(size * 0.42), Math.round(size * 0.38), Math.round(size * 0.35)]
      };
    }
    return {
      timeline: ["0M", "6M", "12M", "18M", "24M"],
      treated: [241, 230, 212, 195, 182],
      control: [241, 218, 190, 162, 145]
    };
  };

  const kmRiskData = getKmRiskData();

  // Propensity Overlap Positivity Data mapping (Beta distributions emulation)
  const getPositivityData = () => {
    const data = [];
    for (let i = 0; i <= 20; i++) {
      const p = i / 20;
      // Treated curve peak at 0.62
      const treatedDensity = Math.exp(-Math.pow(p - 0.62, 2) / 0.04) * 85;
      // Control curve peak at 0.38
      const controlDensity = Math.exp(-Math.pow(p - 0.38, 2) / 0.06) * 80;
      data.push({
        propensity: p.toFixed(2),
        Treated: round(treatedDensity, 1),
        Control: round(controlDensity, 1)
      });
    }
    return data;
  };

  const positivityData = getPositivityData();

  // HEOR outcomes-based contracting math equations
  const getHeorCalculations = () => {
    const hr = causalImpact ? causalImpact.hazard_ratio : 0.87;
    // ARR = (Baseline treated event risk * (1 - HR))
    const baselineControlRisk = 0.098; // 9.8% MACE baseline event risk
    const arr = baselineControlRisk * (1 - hr);
    
    // NNT = 1 / ARR
    const nnt = Math.round(1 / arr);
    
    // Net Payer Formulary Savings = (ARR * premiumPopulation * monthlyDrugCost * 12 * 0.3)
    const totalEventsAvoided = Math.round(arr * (premiumPopulation / 100000) * 110);
    const netSavings = totalEventsAvoided * 38500; // average cost of MACE avoided
    
    // BioPharma Outcomes Rebate Risk Pool = (MACE Events occurred * monthlyDrugCost * 12 * rebatePct)
    const eventsTreatedOccurred = Math.round(baselineControlRisk * hr * (premiumPopulation / 250));
    const biopharmaLiability = eventsTreatedOccurred * monthlyDrugCost * 24 * (rebateGuaranteePct / 100);

    return {
      arrPct: round(arr * 100, 2),
      nnt: nnt,
      totalEventsAvoided: totalEventsAvoided,
      netSavings: round(netSavings / 1000000, 2), // in Millions
      biopharmaLiability: round(biopharmaLiability / 1000, 1) // in Thousands
    };
  };

  const heor = getHeorCalculations();

  const getBudgetProjections = () => {
    const data = [];
    const months = [0, 4, 8, 12, 16, 20, 24];
    const totalSavings = heor.netSavings; // in millions
    const cohortVolume = premiumPopulation * 0.05; 
    const baselineCost = (cohortVolume * monthlyDrugCost * 24) / 1000000; // in Millions
    const managedCost = baselineCost - totalSavings;
    
    for (let m of months) {
      const pct = m / 24;
      data.push({
        month: `M${m}`,
        "Standard Cost": parseFloat((baselineCost * pct).toFixed(2)),
        "Managed Cost": parseFloat((managedCost * pct).toFixed(2)),
        "Cumulative Savings": parseFloat((totalSavings * pct).toFixed(2))
      });
    }
    return data;
  };
  
  const budgetProjections = getBudgetProjections();



  return (
    <div className="min-h-screen flex flex-col bg-[#030712] text-slate-100 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(20,184,166,0.08),rgba(255,255,255,0))] p-4 font-sans selection:bg-teal-500 selection:text-white">
      
      {/* Fixed Header Panel */}
      <header className="flex-none flex justify-between items-center border-b border-slate-800/80 pb-2 mb-2">
        <div className="flex items-center gap-2.5">
          <div className="bg-gradient-to-r from-teal-500 to-emerald-500 text-white p-2 rounded-lg shadow-md shadow-teal-500/10">
            <Activity size={22} />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-white leading-none">
              BIOPHARMA REAL-WORLD INSIGHTS (RWI) HUB
            </h1>
            <p className="text-xs text-slate-400 font-mono mt-0.5">Enterprise Multi-Agent Emulation Sandbox v2.0</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3.5 font-mono text-xs">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-emerald-500/20 shadow"></span>
            <span className="text-slate-300 font-medium">FastAPI: 127.0.0.1:8082</span>
          </div>
          <div className="flex items-center gap-1.5 border-l border-slate-800 pl-3">
            <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-emerald-500/20 shadow"></span>
            <span className="text-slate-300 font-medium">BigQuery: OMOP_v6_Simulated</span>
          </div>
        </div>
      </header>

      {/* Guided Decision-Tree Walkthrough Active Status Bar */}
      <div className="flex-none bg-teal-950/20 border border-teal-800/40 p-3 rounded-xl mb-2 text-xs flex items-center justify-between shadow-sm gap-4">
        <div className="flex items-center gap-2 flex-1">
          <HelpCircle size={16} className="text-teal-400 shrink-0 animate-pulse" />
          <span className="font-bold text-teal-300 shrink-0">ACTIVE STEP-BY-STEP RWI GUIDE:</span>
          <span className="text-teal-100 font-medium">{stepGuidance}</span>
        </div>
        {currentStep === 'INTRO' && jobStatus === 'COMPLETED' && (
          <button 
            onClick={() => handleSelectStep('COHORT_BUILT', "Step 1 Complete: Cohort discovered! Click on the cohort card demographics (Panel 1) to drill down.")} 
            className="bg-gradient-to-r from-teal-500 to-emerald-500 hover:opacity-90 text-white px-3 py-1 rounded font-bold flex items-center gap-1 transition-all text-[10px] shadow-[0_0_15px_rgba(20,184,166,0.2)]"
          >
            BEGIN WALKTHROUGH <ArrowRight size={12} />
          </button>
        )}
      </div>

      {/* Premium Slide navigation Tabs Bar */}
      <div className="flex-none flex items-center justify-between border border-slate-850 bg-slate-900/20 backdrop-blur-md p-1.5 rounded-xl mb-2 text-xs shadow-sm">
        <div className="flex gap-2">
          {(['EMULATOR', 'COHORT_STUDY', 'HEOR_ECONOMICS', 'VAULT'] as const).map((workspace) => (
            <button
              key={workspace}
              onClick={() => setActiveWorkspace(workspace)}
              className={`px-5 py-2 rounded-lg font-bold transition-all flex items-center gap-2 uppercase tracking-wider text-[10.5px] cursor-pointer ${activeWorkspace === workspace ? 'bg-gradient-to-r from-teal-950/60 to-emerald-950/60 border border-teal-500/30 text-teal-300 shadow-[0_0_15px_rgba(20,184,166,0.1)]' : 'text-slate-400 hover:text-white hover:bg-slate-800/40'}`}
            >
              {workspace === 'EMULATOR' && <>📊 Study Emulator</>}
              {workspace === 'COHORT_STUDY' && <>🔬 Cohort Studio</>}
              {workspace === 'HEOR_ECONOMICS' && <>💰 HTA HEOR Economics</>}
              {workspace === 'VAULT' && <>📄 Regulatory Vault</>}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2.5 pr-1">
          <a 
            href={`${API_BASE}/docs/playbook.html`} 
            target="_blank"
            rel="noreferrer"
            className="bg-slate-850 hover:bg-slate-800 border border-slate-700/60 text-slate-300 px-4 py-1.5 rounded-lg shadow-sm transition-all flex items-center gap-1.5 font-bold text-[10px] uppercase tracking-wider"
          >
            📖 Open Playbook Center
          </a>
        </div>
      </div>

      {/* ==================== WORKSPACE CONTENT VIEWS ==================== */}
      
      {/* 1. STUDY EMULATOR WORKSPACE */}
      {activeWorkspace === 'EMULATOR' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Fixed Search Console & Dynamic Filter Toolbar */}
          <section className="flex-none bg-slate-900/30 border border-slate-800/80 backdrop-blur-md rounded-xl p-3.5 mb-3 shadow-md">
            <div className="flex gap-4 items-center justify-between">
              {/* Clinical Query Input */}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-3.5 text-slate-500" size={18} />
                <input 
                  type="text"
                  className="w-full bg-slate-950/60 border border-slate-800/80 pl-10 pr-4 py-3 rounded-lg focus:outline-none focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/30 text-xs font-mono text-teal-300 placeholder:text-slate-500 font-medium"
                  placeholder="Input clinical research query (TTE, G-Index, SDOH covariates)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  disabled={jobStatus === 'IN_PROGRESS'}
                />
              </div>

              {/* Dynamic Filter Toolbar */}
              {demographics && (
                <div className="flex items-center gap-3 border-l border-slate-800 pl-4 font-mono text-xs">
                  <span className="text-slate-400 font-bold flex items-center gap-1"><Filter size={13} /> DRILL FILTERS:</span>
                  {/* Age filters */}
                  <div className="flex bg-slate-950/60 border border-slate-800 rounded p-0.5">
                    {(['ALL', '60-70', '70-80', '80+'] as const).map((age) => (
                      <button
                        key={age}
                        onClick={() => setAgeFilter(age)}
                        className={`px-3 py-1 rounded transition-all font-bold cursor-pointer ${ageFilter === age ? 'bg-teal-950/40 border border-teal-500/30 text-teal-300' : 'text-slate-400 hover:text-slate-200'}`}
                      >
                        {age}
                      </button>
                    ))}
                  </div>
                  {/* Gender filters */}
                  <div className="flex bg-slate-950/60 border border-slate-800 rounded p-0.5">
                    {(['ALL', 'FEMALE', 'MALE'] as const).map((g) => (
                      <button
                        key={g}
                        onClick={() => setGenderFilter(g)}
                        className={`px-3 py-1 rounded transition-all font-bold cursor-pointer ${genderFilter === g ? 'bg-teal-950/40 border border-teal-500/30 text-teal-300' : 'text-slate-400 hover:text-slate-200'}`}
                      >
                        {g === 'ALL' ? 'ALL GENDERS' : g}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <button
                onClick={() => handleLaunchStudy()}
                disabled={jobStatus === 'IN_PROGRESS'}
                className="bg-gradient-to-r from-teal-500 to-emerald-500 hover:opacity-90 disabled:bg-slate-800 disabled:text-slate-500 text-white font-extrabold px-6 py-3 rounded-lg text-sm flex items-center gap-2 transition-all duration-300 shadow-[0_0_20px_rgba(20,184,166,0.2)] disabled:cursor-not-allowed shrink-0 cursor-pointer"
              >
                {jobStatus === 'IN_PROGRESS' ? (
                  <RefreshCw size={14} className="animate-spin" />
                ) : (
                  <Play size={14} fill="currentColor" />
                )}
                RUN STUDY
              </button>
            </div>
            
            {/* Premium Sample Suggestion Pills */}
            <div className="flex items-center gap-2 mt-2 overflow-x-auto pb-1 border-t border-slate-800/60 pt-2 shrink-0">
              <span className="text-[9px] font-bold text-slate-500 font-mono uppercase tracking-wider whitespace-nowrap shrink-0">💡 SUGGESTED COMPARATIVE SCENARIOS:</span>
              {suggestionPrompts.map((prompt, idx) => (
                <button 
                  key={idx}
                  onClick={() => {
                    setSearchQuery(prompt);
                    handleLaunchStudy(prompt);
                  }}
                  disabled={jobStatus === 'IN_PROGRESS'}
                  className="text-[10px] bg-slate-950/40 hover:bg-teal-950/40 border border-slate-800/60 hover:border-teal-500/30 px-3 py-1.5 rounded-full font-mono text-slate-400 hover:text-teal-300 transition-all duration-200 whitespace-nowrap shadow-sm hover:shadow-md cursor-pointer"
                >
                  {prompt.slice(0, 70)}...
                </button>
              ))}
            </div>
            
            {/* Progress bar */}
            {jobStatus !== 'IDLE' && (
              <div className="mt-3 border-t border-slate-800 pt-2.5 flex items-center justify-between gap-4">
                <div className="flex-1">
                  <div className="flex justify-between text-xs font-mono mb-1.5">
                    <span className="text-teal-400 font-bold truncate max-w-[80%]">{statusMessage}</span>
                    <span className="text-slate-400 font-bold">{currentProgress}%</span>
                  </div>
                  <div className="h-1.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800/50">
                    <div 
                      className="h-full bg-gradient-to-r from-teal-500 to-emerald-500 transition-all duration-500 rounded-full"
                      style={{ width: `${currentProgress}%` }}
                    ></div>
                  </div>
                </div>
                <div className="font-mono text-xs border border-slate-800 bg-slate-950/40 px-3 py-1.5 rounded-md shrink-0">
                  Status: <span className={`font-bold ${jobStatus === 'COMPLETED' ? 'text-emerald-400' : jobStatus === 'FAILED' ? 'text-rose-500' : 'text-amber-500 animate-pulse'}`}>{jobStatus}</span>
                </div>
              </div>
            )}
          </section>

          {/* Content Grid */}
          <div className="grid grid-cols-12 gap-4 mb-4">
            
            {/* COLUMN 1: Cohort Explorer (Top) & Trial Generalizability (Bottom) */}
            <div className="col-span-4 flex flex-col gap-4">
              {/* 1. Cohort Definition Card */}
              <section 
                onClick={() => handleSelectStep('COHORT_BUILT', "Step 1 Complete: Cohort built! Review standard mapped ontologies. Next step: Click on G-Index card (Panel 2) to run G-Index Trial generalizability audits.")}
                className={`bg-slate-900/40 border backdrop-blur-md rounded-xl p-3.5 shadow-md flex flex-col min-h-[380px] cursor-pointer transition-all duration-300 ${currentStep === 'COHORT_BUILT' ? 'border-teal-500 ring-2 ring-teal-500/15 scale-[1.01]' : 'border-slate-800/80'}`}
              >
                <div className="flex items-center justify-between border-b border-slate-800/60 pb-2.5 mb-2.5 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <Database size={18} className="text-teal-500" />
                    <h2 className="text-sm font-extrabold uppercase tracking-wider text-white">1. Cohort Definition</h2>
                  </div>
                  {/* Drill Down Toggle */}
                  {demographics && (
                    <div className="flex bg-slate-950/60 border border-slate-800 rounded p-0.5 font-mono text-[10px]">
                      <button
                        onClick={(e) => { e.stopPropagation(); setDrillDownMode('AGGREGATE'); }}
                        className={`px-2.5 py-0.5 rounded transition-all font-bold cursor-pointer ${drillDownMode === 'AGGREGATE' ? 'bg-teal-950/40 border border-teal-500/30 text-teal-300' : 'text-slate-400 hover:text-slate-200'}`}
                      >
                        Roll Up
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); setDrillDownMode('PATIENT_LOGS'); }}
                        className={`px-2.5 py-0.5 rounded transition-all font-bold cursor-pointer ${drillDownMode === 'PATIENT_LOGS' ? 'bg-teal-950/40 border border-teal-500/30 text-teal-300' : 'text-slate-400 hover:text-slate-200'}`}
                      >
                        Drill Down
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent text-xs">
                  {drillDownMode === 'AGGREGATE' ? (
                    /* Aggregate Roll Up View */
                    <>
                      <div className="bg-slate-950/40 border border-slate-850 p-3.5 rounded-xl text-center relative overflow-hidden">
                        <span className="text-slate-400 block text-[10px] font-bold uppercase tracking-wide">Matched Patient Pool</span>
                        <span className="font-extrabold text-4xl text-teal-400 block my-1 font-mono tracking-tight">
                          {activeDemo ? activeDemo.size : activeCohortSizeVal}
                        </span>
                        <span className="text-[9px] text-slate-555 font-mono">Washing rule: 180-day baseline continuous enrollment</span>
                      </div>

                      {activeDemo && (
                        <div className="space-y-3">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono block">Demographic Characteristics</span>
                          <div className="grid grid-cols-2 gap-2.5 text-[11px] font-mono">
                            <div className="bg-slate-950/20 border border-slate-850 p-2.5 rounded-lg">
                              <span className="text-slate-500 block text-[8px] font-bold">MEAN AGE</span>
                              <span className="font-extrabold text-sm text-white">{activeDemo.mean_age} yrs</span>
                            </div>
                            <div className="bg-slate-950/20 border border-slate-850 p-2.5 rounded-lg">
                              <span className="text-slate-500 block text-[8px] font-bold">GENDER SPLIT</span>
                              <span className="font-extrabold text-sm text-white">{activeDemo.female_percentage}% Female</span>
                            </div>
                            <div className="bg-slate-950/20 border border-slate-850 p-2.5 rounded-lg">
                              <span className="text-slate-500 block text-[8px] font-bold">EGFR AVG</span>
                              <span className="font-extrabold text-sm text-teal-400">{activeDemo.mean_egfr} mL/min</span>
                            </div>
                            <div className="bg-slate-950/20 border border-slate-850 p-2.5 rounded-lg">
                              <span className="text-slate-500 block text-[8px] font-bold">HBA1C AVG</span>
                              <span className="font-extrabold text-sm text-white">{activeDemo.mean_hba1c}%</span>
                            </div>
                          </div>

                          {/* Drill Across Concept Badges */}
                          {concepts && (
                            <div className="border-t border-slate-850 pt-2.5">
                              <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 font-mono block mb-2">Drill Across Mapped Concepts:</span>
                              <div className="flex flex-wrap gap-2 pb-1">
                                <button 
                                  onClick={(e) => { e.stopPropagation(); setActiveConceptSet(concepts.drug.concept_name); }}
                                  className={`text-[10px] px-3 py-1.5 border rounded-full font-mono font-bold transition-all cursor-pointer ${activeConceptSet === concepts.drug.concept_name ? 'bg-teal-950/40 border border-teal-500/30 text-teal-300 shadow-[0_0_10px_rgba(20,184,166,0.1)]' : 'bg-slate-950/40 border border-slate-850 text-slate-400 hover:text-white'}`}
                                >
                                  💊 {concepts.drug.concept_name}
                                </button>
                                {concepts.inclusions.map((inc: any, idx: number) => (
                                  <button
                                    key={idx}
                                    onClick={(e) => { e.stopPropagation(); setActiveConceptSet(inc.concept_name); }}
                                    className={`text-[10px] px-3 py-1.5 border rounded-full font-mono font-bold transition-all cursor-pointer ${activeConceptSet === inc.concept_name ? 'bg-teal-950/40 border border-teal-500/30 text-teal-300 shadow-[0_0_10px_rgba(20,184,166,0.1)]' : 'bg-slate-950/40 border border-slate-850 text-slate-400 hover:text-white'}`}
                                  >
                                    🔬 {inc.concept_name}
                                  </button>
                                ))}
                              </div>

                              {/* Drill Across Concept Metadata Card */}
                              {activeConceptSet && (
                                <div className="mt-2.5 bg-slate-950 border border-slate-850 p-3 rounded-lg text-[10px] font-mono relative shadow-sm">
                                  <button onClick={(e) => { e.stopPropagation(); setActiveConceptSet(null); }} className="absolute top-1.5 right-2.5 text-slate-500 hover:text-slate-350 font-sans font-bold text-xs cursor-pointer">✕</button>
                                  <span className="text-teal-400 font-extrabold block mb-1.5">{activeConceptSet} Details</span>
                                  <div className="space-y-1 text-slate-400">
                                    <div>Standard Vocabulary: <span className="text-white font-bold">SNOMED / RxNorm</span></div>
                                    <div>Resolved OMOP ID: <span className="text-white font-bold">443611 / 19000001</span></div>
                                    <div>Hierarchical Descendants: <span className="text-emerald-400 font-bold">4 Active children mapped</span></div>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    /* Detailed Patient Registry Drill Down View */
                    <div className="space-y-2.5">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 font-mono block">Drill Down: Subject Case Registry</span>
                      <div className="border border-slate-850 rounded-lg overflow-hidden text-[10px] font-mono bg-slate-900 shadow-sm">
                        <table className="w-full text-left">
                          <thead>
                            <tr className="bg-slate-950 border-b border-slate-850 text-slate-400 font-bold">
                              <th className="p-2">Patient ID</th>
                              <th className="p-2">Age</th>
                              <th className="p-2">Gender</th>
                              <th className="p-2">eGFR</th>
                              <th className="p-2 text-right">Event Day</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/40 text-slate-300">
                            {(() => {
                              const filtered = MOCK_PATIENTS.filter(p => {
                                if (ageFilter === '60-70' && (p.age < 60 || p.age > 70)) return false;
                                if (ageFilter === '70-80' && (p.age < 70 || p.age > 80)) return false;
                                if (ageFilter === '80+' && p.age < 80) return false;
                                if (genderFilter === 'FEMALE' && p.gender !== 'Female') return false;
                                if (genderFilter === 'MALE' && p.gender !== 'Male') return false;
                                return true;
                              });
                              if (filtered.length === 0) {
                                return (
                                  <tr>
                                    <td colSpan={5} className="p-4 text-center text-slate-500 font-mono italic">No matched subjects in selected filter slice.</td>
                                  </tr>
                                );
                              }
                              return filtered.map((p, idx) => (
                                <tr key={idx} className="hover:bg-slate-900/30">
                                  <td className="p-2 font-bold text-teal-400">{p.id}</td>
                                  <td className="p-2 font-semibold">{p.age}</td>
                                  <td className="p-2">{p.gender}</td>
                                  <td className="p-2 font-semibold">{p.egfr}</td>
                                  <td className={`p-2 text-right font-bold ${p.event === 'MACE Event' ? 'text-rose-400' : 'text-slate-400'}`}>{p.days}d</td>
                                </tr>
                              ));
                            })()}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* 2. Trial Generalizability Card */}
              <section 
                onClick={() => handleSelectStep('G_AUDITED', "Step 2 Complete: G-Index audited! Loosening renal mismatches yields expansion slots. Next: Click on Causal Outcomes card (Panel 3) to fit propensity-weighed Cox hazard ratios.")}
                className={`bg-slate-900/40 border backdrop-blur-md rounded-xl p-3.5 shadow-md flex flex-col min-h-[380px] cursor-pointer transition-all duration-300 ${currentStep === 'G_AUDITED' ? 'border-teal-500 ring-2 ring-teal-500/15 scale-[1.01]' : 'border-slate-800/80'}`}
              >
                <div className="flex items-center justify-between border-b border-slate-800/60 pb-2 mb-2 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <ShieldAlert size={18} className="text-emerald-500" />
                    <h2 className="text-sm font-extrabold uppercase tracking-wider text-white">2. Trial Generalizability</h2>
                  </div>
                  <span className="bg-emerald-950/40 border border-emerald-800/50 text-emerald-400 text-[9px] font-mono px-2 py-0.5 rounded font-semibold">G-Index</span>
                </div>

                <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent text-xs">
                  {gIndex !== null ? (
                    <div className="space-y-3.5">
                      <div className="bg-slate-950/40 border border-slate-850 p-3 rounded-lg flex items-center justify-between shadow-sm">
                        <div>
                          <span className="text-slate-400 block text-[10px] font-bold uppercase tracking-wide">Representativeness G-Index</span>
                          <span className="font-extrabold text-3xl text-emerald-400 font-mono my-0.5 block">{gIndex * 100}%</span>
                          <span className="text-[10px] text-slate-400 block font-medium">Status: <span className="font-bold text-emerald-400">{gLevel} FIT</span></span>
                        </div>
                        <div className="h-14 w-14 rounded-full border-4 border-slate-800 flex items-center justify-center relative bg-slate-950">
                          <span className="text-xs font-extrabold font-mono text-emerald-400">{gIndex * 100}%</span>
                        </div>
                      </div>

                      {/* Mismatch warnings list */}
                      <div className="space-y-2">
                        <span className="font-extrabold uppercase text-slate-400 block text-[9px] tracking-wider font-mono">Critical Mismatches Mapped</span>
                        {mismatchFlags.map((flag, idx) => (
                          <div key={idx} className="bg-amber-950/20 border border-amber-900/55 p-3 rounded-md flex items-start gap-2.5 text-xs shadow-sm">
                            <AlertTriangle size={14} className="text-amber-400 shrink-0 mt-0.5" />
                            <div>
                              <span className="font-extrabold text-amber-300 block">{flag.variable} Mismatch</span>
                              <span className="text-slate-350 text-[10px] leading-normal block mt-1 font-medium">{flag.description}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="h-full flex items-center justify-center text-slate-500 font-mono text-xs">Awaiting G-Index audits...</div>
                  )}
                </div>
              </section>
            </div>

            {/* COLUMN 2: Causal Outcomes (Full Height) */}
            <div className="col-span-4 flex flex-col gap-4">
              {/* 3. Causal Outcomes Card */}
              <section 
                onClick={() => handleSelectStep('SURVIVAL_RUN', "Step 3 Complete: Propensity Survival Fitted! Double Machine Learning validates 0.87 Cox HR. Next: Click on FDA Briefing card (Panel 4) to review and lock the SHA-256 signature protocol.")}
                className={`bg-slate-900/40 border backdrop-blur-md rounded-xl p-3.5 shadow-md flex flex-col flex-1 h-full min-h-[776px] cursor-pointer transition-all duration-300 ${currentStep === 'SURVIVAL_RUN' ? 'border-teal-555 ring-2 ring-teal-500/15 scale-[1.01]' : 'border-slate-800/80'}`}
              >
                <div className="flex items-center justify-between border-b border-slate-800/60 pb-2 mb-2 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <Activity size={18} className="text-teal-500" />
                    <h2 className="text-sm font-extrabold uppercase tracking-wider text-white">3. Causal Outcomes</h2>
                  </div>
                  {/* Chart Type Toggle */}
                  {causalImpact && (
                    <div className="flex bg-slate-950/60 border border-slate-800 rounded p-0.5 font-mono text-[9px]">
                      {(['KM', 'SMD', 'POSITIVITY'] as const).map((type) => (
                        <button
                          key={type}
                          onClick={(e) => { e.stopPropagation(); setActiveChartType(type); }}
                          className={`px-2 py-0.5 rounded transition-all font-bold cursor-pointer ${activeChartType === type ? 'bg-teal-950/40 border border-teal-500/30 text-teal-300' : 'text-slate-400 hover:text-white'}`}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto space-y-3 pr-1 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent text-xs">
                  {causalImpact ? (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-3 gap-3 font-mono text-xs">
                        <div className="bg-slate-950/40 border border-slate-850 p-2.5 rounded-xl text-center shadow-sm">
                          <span className="text-slate-400 block text-[8.5px] font-bold uppercase">HAZARD RATIO</span>
                          <span className="font-extrabold text-2xl text-teal-400 block my-0.5">{causalImpact.hazard_ratio}</span>
                          <span className="text-[8px] text-slate-550 block font-medium">95% CI: {causalImpact.lower_95_ci}-{causalImpact.upper_95_ci}</span>
                        </div>
                        <div className="bg-slate-950/40 border border-slate-850 p-2.5 rounded-xl text-center flex flex-col justify-between shadow-sm">
                          <span className="text-slate-400 block text-[8.5px] font-bold uppercase">DML ESTIMATOR HR</span>
                          <span className="font-extrabold text-2xl text-cyan-400 block my-0.5">{dmlMetrics.hazard_ratio}</span>
                          <span className="text-[8px] text-slate-550 block font-medium">p-value: {dmlMetrics.p_value}</span>
                        </div>
                        <div className="bg-slate-950/40 border border-slate-850 p-2.5 rounded-xl text-center flex flex-col justify-between shadow-sm">
                          <span className="text-slate-400 block text-[8.5px] font-bold uppercase">E-VALUE BOUND</span>
                          <span className="font-extrabold text-2xl text-emerald-405 block my-0.5">1.55</span>
                          <span className="text-[8px] text-slate-550 block font-medium">Bias tolerance</span>
                        </div>
                      </div>

                      {/* E-Value Sensitivity Simulation Control */}
                      <div className="bg-slate-950/60 border border-slate-850 p-3 rounded-xl font-mono text-[11px] text-slate-350 space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-slate-450 uppercase text-[9px] tracking-wider">Unmeasured Bias Simulator</span>
                          <span className={`text-[10px] px-2 py-0.5 rounded font-extrabold ${confounderStrength < 1.55 ? 'bg-emerald-950/40 border border-emerald-800/40 text-emerald-400' : 'bg-rose-950/40 border border-rose-800/40 text-rose-400'}`}>
                            {confounderStrength < 1.55 ? '🛡️ RESILIENT TO BIAS' : '⚠️ VULNERABLE TO BIAS'}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-[10px]">
                          <span>Simulated Confounder RR strength: <strong className="text-teal-400">{confounderStrength.toFixed(2)}</strong></span>
                          <span className="text-slate-500">Threshold: 1.55</span>
                        </div>
                        <input 
                          type="range"
                          min="1.0"
                          max="3.0"
                          step="0.05"
                          value={confounderStrength}
                          onChange={(e) => setConfounderStrength(parseFloat(e.target.value))}
                          className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-teal-500"
                        />
                        <p className="text-[9px] text-slate-400 leading-relaxed font-sans mt-1">
                          {confounderStrength < 1.55 
                            ? `Even if an unmeasured baseline confounder has a relative risk of ${confounderStrength.toFixed(2)} with both treatment and outcome, it is too weak to explain away the treatment association.`
                            : `An unmeasured confounder of strength ${confounderStrength.toFixed(2)} is strong enough to nullify the observed hazard ratio of ${causalImpact.hazard_ratio}. Findings are sensitive to unmeasured bias.`
                          }
                        </p>
                      </div>

                      {/* Toggleable Chart Viewport */}
                      <div className="h-[320px] w-full border border-slate-800 bg-slate-950 rounded-lg p-2 shrink-0 shadow-inner relative">
                        {activeChartType === 'KM' && (
                          /* Kaplan-Meier Survival Plot */
                          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                            <AreaChart data={kmData} margin={{ top: 5, right: 5, left: -32, bottom: -5 }}>
                              <defs>
                                <linearGradient id="kmTreated" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor="#ec4899" stopOpacity="0.45"/>
                                  <stop offset="95%" stopColor="#8b5cf6" stopOpacity="0.01"/>
                                </linearGradient>
                                <linearGradient id="kmControl" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor="#06b6d4" stopOpacity="0.3"/>
                                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.01}/>
                                </linearGradient>
                              </defs>
                              <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                              <XAxis dataKey="timeline" stroke="#475569" style={{ fontSize: 9, fontFamily: 'monospace' }} />
                              <YAxis domain={[75, 100]} stroke="#475569" style={{ fontSize: 9, fontFamily: 'monospace' }} />
                              <Tooltip content={<CustomTooltip />} />
                              <Legend verticalAlign="top" height={24} iconType="circle" wrapperStyle={{ fontSize: 9, fontFamily: 'sans-serif', fontWeight: 'bold', color: '#94a3b8' }} />
                              <Area type="monotone" name="Treated (Glucogen-XR)" dataKey="survival_treated" stroke="#ec4899" strokeWidth={3} fill="url(#kmTreated)" />
                              <Area type="monotone" name="Control (Standard Care)" dataKey="survival_control" stroke="#06b6d4" strokeWidth={2} strokeDasharray="4 4" fill="url(#kmControl)" />
                            </AreaChart>
                          </ResponsiveContainer>
                        )}
                        {activeChartType === 'SMD' && (
                          /* Propensity balance scatter plot */
                          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                            <ScatterChart margin={{ top: 5, right: 5, left: -32, bottom: -5 }}>
                              <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                              <XAxis type="number" dataKey="idx" name="Covariate Index" domain={[0.5, 5.5]} stroke="#475569" style={{ fontSize: 9, fontFamily: 'monospace' }} tickCount={6} />
                              <YAxis type="number" dataKey="before" name="SMD Value" domain={[0, 0.5]} stroke="#475569" style={{ fontSize: 9, fontFamily: 'monospace' }} />
                              <ReferenceLine y={0.10} stroke="#f43f5e" strokeDasharray="3 3" strokeWidth={1.5} label={{ value: '10% Bias Threshold', fill: '#fb7185', fontSize: 8, position: 'top', fontFamily: 'monospace' }} />
                              <Tooltip cursor={{ strokeDasharray: '3 3' }} content={<SmdTooltip />} />
                              <Legend verticalAlign="top" height={24} wrapperStyle={{ fontSize: 9, fontFamily: 'sans-serif', fontWeight: 'bold' }} />
                              <Scatter name="Unadjusted Cohort" data={smdData} dataKey="before" fill="#475569" shape="circle" />
                              <Scatter name="Propensity Matched" data={smdData} dataKey="after" fill="#38bdf8" shape="diamond" />
                            </ScatterChart>
                          </ResponsiveContainer>
                        )}
                        {activeChartType === 'POSITIVITY' && (
                          /* Propensity score positivity density overlap chart */
                          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                            <AreaChart data={positivityData} margin={{ top: 5, right: 5, left: -32, bottom: -5 }}>
                              <defs>
                                <linearGradient id="posTreated" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor="#10b981" stopOpacity="0.4"/>
                                  <stop offset="95%" stopColor="#10b981" stopOpacity="0.01"/>
                                </linearGradient>
                                <linearGradient id="posControl" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor="#f43f5e" stopOpacity="0.3"/>
                                  <stop offset="95%" stopColor="#f43f5e" stopOpacity="0.01"/>
                                </linearGradient>
                              </defs>
                              <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                              <XAxis dataKey="propensity" stroke="#475569" style={{ fontSize: 9, fontFamily: 'monospace' }} />
                              <YAxis stroke="#475569" style={{ fontSize: 9, fontFamily: 'monospace' }} />
                              <Tooltip content={<PositivityTooltip />} />
                              <Legend verticalAlign="top" height={24} wrapperStyle={{ fontSize: 9, fontFamily: 'sans-serif', fontWeight: 'bold' }} />
                              <Area type="monotone" name="Treated Cohort" dataKey="Treated" stroke="#10b981" fill="url(#posTreated)" strokeWidth={2.5} />
                              <Area type="monotone" name="Control Cohort" dataKey="Control" stroke="#f43f5e" fill="url(#posControl)" strokeWidth={2} strokeDasharray="4 4" />
                            </AreaChart>
                          </ResponsiveContainer>
                        )}
                      </div>

                      {/* Premium KM Numbers-at-Risk Regulatory Table */}
                      {activeChartType === 'KM' && (
                        <div className="mt-1 bg-slate-950/40 border border-slate-850 rounded-lg p-2 font-mono text-[8.5px] shadow-sm">
                          <span className="font-extrabold text-slate-400 block uppercase text-[7.5px] tracking-wider mb-1">SUBJECTS AT RISK (FDA COMPLIANT)</span>
                          <div className="grid grid-cols-6 gap-1 text-center border-b border-slate-850 pb-1 font-bold text-slate-500 uppercase">
                            <span>Group</span>
                            {kmRiskData.timeline.map((t, idx) => <span key={idx}>{t}</span>)}
                          </div>
                          <div className="grid grid-cols-6 gap-1 text-center pt-1 text-teal-400 font-bold">
                            <span className="text-slate-500 text-left truncate">Treated</span>
                            {kmRiskData.treated.map((v, idx) => <span key={idx}>{v}</span>)}
                          </div>
                          <div className="grid grid-cols-6 gap-1 text-center pt-1 text-slate-300 font-semibold">
                            <span className="text-slate-500 text-left truncate">Control</span>
                            {kmRiskData.control.map((v, idx) => <span key={idx}>{v}</span>)}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="h-full flex items-center justify-center text-slate-500 font-mono text-xs">Awaiting survival analytics...</div>
                  )}
                </div>
              </section>
            </div>

            {/* COLUMN 3: Clinical Operations (Top) & Regulatory Briefing (Bottom) */}
            <div className="col-span-4 flex flex-col gap-4">
              {/* 4. Clinical Operations Optimizer */}
              <section className="bg-slate-900/40 border border-slate-800/80 backdrop-blur-md p-3.5 rounded-xl shadow-md flex flex-col min-h-[380px]">
                <div className="flex items-center justify-between border-b border-slate-800/60 pb-2 mb-2 shrink-0">
                  <span className="text-sm font-extrabold uppercase tracking-wider flex items-center gap-1.5 text-white">
                    <Globe size={18} className="text-teal-400 animate-pulse" /> 4. Clinical Operations Optimizer
                  </span>
                  <span className="bg-teal-950/40 border border-teal-800/50 text-teal-400 text-[9px] font-mono px-2 py-0.5 rounded font-semibold">HTA Economics</span>
                </div>

                <div className="flex-1 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent text-xs">
                  {recruitmentOpt ? (
                    <div className="space-y-3">
                      <div className="bg-slate-905/40 border border-slate-850 p-3 rounded-lg font-mono space-y-1.5 text-xs shadow-sm">
                        <div className="flex justify-between">
                          <span className="text-slate-400 font-medium">Loosening GFR exclusion:</span>
                          <span className="text-cyan-400 font-extrabold">{recruitmentOpt.proposed_egfr_eligibility} mL/min</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400 font-medium">Absolute Patient Gain:</span>
                          <span className="text-emerald-400 font-extrabold">+{recruitmentOpt.absolute_recruitment_gain} patients</span>
                        </div>
                      </div>

                      {/* Target clinical investigator hospital sites */}
                      <div className="space-y-2 font-mono text-xs">
                        <span className="font-extrabold text-slate-400 block uppercase text-[9px] tracking-wider">Target Investigator Site Cap</span>
                        {geospatialSites.map((site, idx) => {
                          const maxSlots = 150; // simulated site cap limit
                          const pct = Math.min((site.potential / maxSlots) * 100, 100);
                          return (
                            <div key={idx} className="bg-slate-900/40 p-2 rounded-xl border border-slate-850 hover:border-teal-500/25 transition-all shadow-sm space-y-1.5">
                              <div className="flex justify-between items-center text-slate-200">
                                <span className="truncate max-w-[180px] flex items-center gap-1.5 font-bold"><MapPin size={10} className="text-teal-400" /> {site.site_name}</span>
                                <span className="text-cyan-400 font-extrabold font-mono shrink-0 text-[10px]">{site.potential} / {maxSlots} slots</span>
                              </div>
                              <div className="h-1 bg-slate-950 rounded-full overflow-hidden border border-slate-900/60">
                                <div 
                                  className="h-full bg-gradient-to-r from-teal-500 to-emerald-500 rounded-full"
                                  style={{ width: `${pct}%` }}
                                ></div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="h-full flex items-center justify-center text-slate-500 font-mono text-xs">Awaiting operational analytics...</div>
                  )}
                </div>
              </section>

              {/* 5. Regulatory Dossier Card */}
              <section 
                onClick={() => handleSelectStep('SUMMARY_LOCKED', "FDA Study Complete! Cryptographic protocol locked. Click 'Export Doc' on Panel 4 or open Playbook to distribute the RWE dossier across BioPharma stakeholders.")}
                className={`bg-slate-900/40 border backdrop-blur-md rounded-xl p-3.5 shadow-md flex flex-col min-h-[380px] cursor-pointer transition-all duration-300 ${currentStep === 'SUMMARY_LOCKED' ? 'border-teal-500/80 ring-2 ring-teal-500/15 scale-[1.01]' : 'border-slate-800/80'}`}
              >
                <div className="flex items-center justify-between border-b border-slate-800/60 pb-2.5 mb-2.5 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <FileText size={18} className="text-teal-500" />
                    <h2 className="text-sm font-extrabold uppercase tracking-wider text-white">5. Regulatory Dossier</h2>
                  </div>
                  <div className="flex bg-slate-950/60 border border-slate-800 rounded p-0.5 font-mono text-[9px]">
                    <button 
                      onClick={(e) => { e.stopPropagation(); setActiveTab('BRIEFING'); }}
                      className={`px-2.5 py-0.5 rounded transition-all font-bold cursor-pointer ${activeTab === 'BRIEFING' ? 'bg-teal-950/40 border border-teal-500/30 text-teal-300' : 'text-slate-400 hover:text-white'}`}
                    >
                      Briefing
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); setActiveTab('SQL'); }}
                      className={`px-2.5 py-0.5 rounded transition-all font-bold cursor-pointer ${activeTab === 'SQL' ? 'bg-teal-950/40 border border-teal-500/30 text-teal-300' : 'text-slate-400 hover:text-white'}`}
                    >
                      SQL
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto bg-slate-950/40 border border-slate-850 p-3 rounded-lg font-mono text-[11px] text-slate-200 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent select-text leading-relaxed shadow-inner flex flex-col">
                  {activeTab === 'BRIEFING' ? (
                    briefingMarkdown ? (
                      <>
                        {/* Briefing Sub-Tabs */}
                        <div className="flex gap-1 overflow-x-auto pb-2 mb-2 border-b border-slate-800/40 shrink-0">
                          {BRIEFING_TABS.map((tab, idx) => {
                            const content = getSectionContent(idx);
                            if (!content && tab.id === 'economics') return null;
                            return (
                              <button
                                key={tab.id}
                                onClick={(e) => { e.stopPropagation(); setActiveBriefingTab(tab.id as any); }}
                                className={`px-2 py-0.5 rounded font-mono text-[9px] font-bold transition-all cursor-pointer whitespace-nowrap ${activeBriefingTab === tab.id ? 'bg-teal-950/40 border border-teal-500/30 text-teal-300' : 'text-slate-400 hover:text-white'}`}
                              >
                                {tab.label}
                              </button>
                            );
                          })}
                        </div>
                        {/* Selected Section Content */}
                        <div className="flex-1 overflow-y-auto min-h-0">
                          <pre className="whitespace-pre-wrap font-sans text-slate-200 leading-relaxed">
                            {getSectionContent(BRIEFING_TABS.findIndex(t => t.id === activeBriefingTab))}
                          </pre>
                        </div>
                      </>
                    ) : (
                      <div className="h-full flex items-center justify-center text-slate-500 text-center text-[10px]">Executive briefing has not been compiled. Click RUN to emulate.</div>
                    )
                  ) : (
                    compiledSql ? (
                      <pre className="text-teal-300 overflow-x-auto text-[10px] leading-normal">{compiledSql}</pre>
                    ) : (
                      <div className="h-full flex items-center justify-center text-slate-500 text-center text-[10px]">OMOP compiler idle.</div>
                    )
                  )}
                </div>
              </section>
            </div>
          </div>
        </div>
      )}
             {/* 2. COHORT STUDIO WORKSPACE */}
      {activeWorkspace === 'COHORT_STUDY' && (
        <div className="flex-1 grid grid-cols-12 gap-4 overflow-hidden mb-1 mt-1">
          
          {/* Left Column: Visual Boolean Criteria checklist */}
          <section className="col-span-4 bg-white border border-slate-200 p-4 rounded-xl flex flex-col overflow-hidden h-full shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-150 pb-2 mb-3 shrink-0">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5"><ListFilter size={18} className="text-teal-600" /> Boolean Inclusion Checklists</h2>
              <span className="bg-teal-50 border border-teal-200 text-teal-700 text-[9px] font-mono px-2 py-0.5 rounded font-semibold">ATLAS Style</span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent text-xs">
              {/* Inclusion Blocks */}
              <div className="space-y-2.5">
                <span className="font-extrabold text-slate-500 text-[9.5px] block uppercase tracking-wider font-mono">Inclusion Variables (AND)</span>
                <div className="bg-slate-50 border border-slate-150 p-3.5 rounded-xl space-y-3 shadow-sm">
                  <label className="flex items-start gap-2.5 cursor-pointer select-none">
                    <input 
                      type="checkbox" 
                      checked={cohortCriteria.t2dm} 
                      onChange={(e) => setCohortCriteria(prev => ({ ...prev, t2dm: e.target.checked }))} 
                      className="mt-1 accent-teal-600 rounded h-4 w-4" 
                    />
                    <div>
                      <span className="font-bold text-slate-800 block">Type 2 Diabetes Mellitus (OMOP ID: 201820)</span>
                      <span className="text-slate-600 text-[10px] leading-relaxed block mt-0.5">Requires standard primary diagnosis condition code recorded in past 365 days.</span>
                    </div>
                  </label>
                  <label className="flex items-start gap-2.5 cursor-pointer select-none border-t border-slate-200 pt-3">
                    <input 
                      type="checkbox" 
                      checked={cohortCriteria.ckd3} 
                      onChange={(e) => setCohortCriteria(prev => ({ ...prev, ckd3: e.target.checked }))} 
                      className="mt-1 accent-teal-600 rounded h-4 w-4" 
                    />
                    <div>
                      <span className="font-bold text-slate-800 block">Moderate Chronic Kidney Disease Stage 3 (OMOP ID: 443611)</span>
                      <span className="text-slate-600 text-[10px] leading-relaxed block mt-0.5">Requires baseline eGFR filtration values between 30.0 and 59.9 mL/min/1.73m².</span>
                    </div>
                  </label>
                  <label className="flex items-start gap-2.5 cursor-pointer select-none border-t border-slate-200 pt-3">
                    <input 
                      type="checkbox" 
                      checked={cohortCriteria.cvRisk} 
                      onChange={(e) => setCohortCriteria(prev => ({ ...prev, cvRisk: e.target.checked }))} 
                      className="mt-1 accent-teal-600 rounded h-4 w-4" 
                    />
                    <div>
                      <span className="font-bold text-slate-800 block">Established Cardiovascular Disease (OMOP ID: 316139)</span>
                      <span className="text-slate-600 text-[10px] leading-relaxed block mt-0.5">Inclusions: Prior Myocardial Infarction (prior MI), Stroke, or Coronary Artery Disease.</span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Exclusion Blocks */}
              <div className="space-y-2.5">
                <span className="font-extrabold text-slate-500 text-[9.5px] block uppercase tracking-wider font-mono">Exclusion Variables (NOT)</span>
                <div className="bg-slate-50 border border-slate-150 p-3.5 rounded-xl space-y-3 shadow-sm">
                  <label className="flex items-start gap-2.5 cursor-pointer select-none">
                    <input 
                      type="checkbox" 
                      checked={cohortCriteria.t1dm} 
                      onChange={(e) => setCohortCriteria(prev => ({ ...prev, t1dm: e.target.checked }))} 
                      className="mt-1 accent-rose-600 rounded h-4 w-4" 
                    />
                    <div>
                      <span className="font-bold text-rose-700 block">Type 1 Diabetes Mellitus (OMOP ID: 201254)</span>
                      <span className="text-slate-600 text-[10px] leading-relaxed block mt-0.5">Excludes auto-immune insulin-dependent diabetes (semaglutide is only for T2DM).</span>
                    </div>
                  </label>
                  <label className="flex items-start gap-2.5 cursor-pointer select-none border-t border-slate-200 pt-3">
                    <input 
                      type="checkbox" 
                      checked={cohortCriteria.esrd} 
                      onChange={(e) => setCohortCriteria(prev => ({ ...prev, esrd: e.target.checked }))} 
                      className="mt-1 accent-rose-600 rounded h-4 w-4" 
                    />
                    <div>
                      <span className="font-bold text-rose-700 block">End-Stage Renal Disease / Dialysis (OMOP ID: 443597)</span>
                      <span className="text-slate-600 text-[10px] leading-relaxed block mt-0.5">Excludes CKD Stage 5 and patients undergoing active hemodialysis.</span>
                    </div>
                  </label>
                  <label className="flex items-start gap-2.5 cursor-pointer select-none border-t border-slate-200 pt-3">
                    <input 
                      type="checkbox" 
                      checked={cohortCriteria.thyroid} 
                      onChange={(e) => setCohortCriteria(prev => ({ ...prev, thyroid: e.target.checked }))} 
                      className="mt-1 accent-rose-600 rounded h-4 w-4" 
                    />
                    <div>
                      <span className="font-bold text-rose-700 block">Medullary Thyroid Carcinoma (OMOP ID: 4283721)</span>
                      <span className="text-slate-600 text-[10px] leading-relaxed block mt-0.5">Black-Box safety warning: Excludes patients with personal thyroid neoplasm histories.</span>
                    </div>
                  </label>
                  <label className="flex items-start gap-2.5 cursor-pointer select-none border-t border-slate-200 pt-3">
                    <input 
                      type="checkbox" 
                      checked={cohortCriteria.dka} 
                      onChange={(e) => setCohortCriteria(prev => ({ ...prev, dka: e.target.checked }))} 
                      className="mt-1 accent-rose-600 rounded h-4 w-4" 
                    />
                    <div>
                      <span className="font-bold text-rose-700 block">Diabetic Ketoacidosis (OMOP ID: 442811)</span>
                      <span className="text-slate-600 text-[10px] leading-relaxed block mt-0.5">Excludes any patients with emergency admissions or primary ICD/SNOMED dka codes.</span>
                    </div>
                  </label>
                  <label className="flex items-start gap-2.5 cursor-pointer select-none border-t border-slate-200 pt-3">
                    <input 
                      type="checkbox" 
                      checked={cohortCriteria.pancreatitis} 
                      onChange={(e) => setCohortCriteria(prev => ({ ...prev, pancreatitis: e.target.checked }))} 
                      className="mt-1 accent-rose-600 rounded h-4 w-4" 
                    />
                    <div>
                      <span className="font-bold text-rose-700 block">Acute Pancreatitis History (OMOP ID: 196420)</span>
                      <span className="text-slate-600 text-[10px] leading-relaxed block mt-0.5">Excludes patients with baseline medical history of pancreatic inflations.</span>
                    </div>
                  </label>
                </div>
              </div>
            </div>
          </section>

          {/* Middle Column: OMOP Concept Set Ancestry Tree */}
          <section className="col-span-4 bg-white border border-slate-200 p-4 rounded-xl flex flex-col overflow-hidden h-full shadow-sm text-slate-800">
            <div className="flex items-center justify-between border-b border-slate-150 pb-2 mb-3 shrink-0">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5"><ArrowUpDown size={18} className="text-teal-600" /> Vocabulary Tree</h2>
              <span className="bg-teal-50 border border-teal-200 text-teal-700 text-[9px] font-mono px-2 py-0.5 rounded font-semibold">Hierarchy Map</span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent text-xs font-mono">
              <div className="text-[10px] text-slate-500 mb-1 leading-normal font-sans">
                Select a baseline condition to inspect resolved descendant and ancestor concepts from SNOMED-CT and RxNorm.
              </div>

              <div className="space-y-2.5">
                {(['T2DM', 'CKD3', 'CV_DISEASE'] as const).map((item) => (
                  <button
                    key={item}
                    onClick={() => setActiveHierarchyConcept(activeHierarchyConcept === item ? null : item)}
                    className={`w-full text-left p-2.5 rounded-xl border transition-all text-xs flex flex-col space-y-1 cursor-pointer ${activeHierarchyConcept === item ? 'bg-teal-50/50 border-teal-500/40 text-teal-850 shadow-sm' : 'bg-slate-50 border-slate-200 hover:border-slate-300 text-slate-800'}`}
                  >
                    <div className="flex justify-between items-center w-full font-bold">
                      <span>{item === 'T2DM' ? 'Type 2 Diabetes (201820)' : item === 'CKD3' ? 'Moderate CKD Stage 3 (443611)' : 'Established CV Disease (316139)'}</span>
                      <span className="text-[9px] bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded font-semibold">{item === 'T2DM' ? '12 Desc' : item === 'CKD3' ? '3 Desc' : '8 Desc'}</span>
                    </div>
                  </button>
                ))}
              </div>

              {activeHierarchyConcept ? (
                <div className="bg-slate-950 text-cyan-400 p-3 rounded-xl border border-slate-900 text-[10.5px] leading-relaxed space-y-2 mt-2 shadow-inner">
                  <div className="text-slate-500 font-bold border-b border-slate-900 pb-1 uppercase text-[8.5px] tracking-wider">RESOLVED CONCEPT HIERARCHY TREE:</div>
                  {activeHierarchyConcept === 'CKD3' && (
                    <div className="space-y-1 font-mono">
                      <div className="text-slate-200 font-bold">└─ [Parent] 443611 - Moderate CKD</div>
                      <div className="text-teal-400 pl-4">├── [Desc] 431857008 - Stage 3 CKD (SNOMED)</div>
                      <div className="text-teal-400 pl-4">├── [Desc] 431857009 - Stage 3A CKD (SNOMED)</div>
                      <div className="text-teal-400 pl-4">└── [Desc] 123456000 - Nephropathy moderate (SNOMED)</div>
                    </div>
                  )}
                  {activeHierarchyConcept === 'T2DM' && (
                    <div className="space-y-1 font-mono">
                      <div className="text-slate-200 font-bold">└─ [Parent] 201820 - Diabetes Mellitus Type 2</div>
                      <div className="text-teal-400 pl-4">├── [Desc] 44054006 - Type 2 Diabetes (SNOMED)</div>
                      <div className="text-teal-400 pl-4">├── [Desc] 19030005 - Diabetes Type II with complications</div>
                      <div className="text-teal-400 pl-4">├── [Desc] 313435003 - Diabetic Nephropathy T2DM</div>
                      <div className="text-slate-500 pl-4 italic">... and 9 additional active mappings resolved</div>
                    </div>
                  )}
                  {activeHierarchyConcept === 'CV_DISEASE' && (
                    <div className="space-y-1 font-mono">
                      <div className="text-slate-200 font-bold">└─ [Parent] 316139 - Cardiovascular Disease</div>
                      <div className="text-teal-400 pl-4">├── [Desc] 22298006 - Myocardial Infarction</div>
                      <div className="text-teal-400 pl-4">├── [Desc] 431055000 - Cerebrovascular Accident (Stroke)</div>
                      <div className="text-teal-400 pl-4">├── [Desc] 1755008 - Coronary Artery Disease</div>
                      <div className="text-slate-550 pl-4 italic">... and 5 additional active mappings resolved</div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="border border-dashed border-slate-200 p-4 text-center text-slate-400 font-mono italic rounded-xl text-[10.5px]">
                  Click a concept above to inspect hierarchical descendancy links.
                </div>
              )}
            </div>
          </section>

          {/* Right Column: Live SQLite cohort query dry-run window */}
          <section className="col-span-4 bg-white border border-slate-200 p-4 rounded-xl flex flex-col overflow-hidden h-full shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-150 pb-2 mb-3 shrink-0">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5"><Database size={18} className="text-teal-600" /> SQL Compiler & Concept ancestor resolving</h2>
              <button onClick={() => alert('Resolving SQLite vocabularies...')} className="bg-slate-50 border border-slate-200 text-[8.5px] font-mono text-slate-600 px-2 py-1 rounded hover:text-teal-700 font-bold shadow-sm">Refresh Vocabularies</button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent text-xs">
              <div className="bg-slate-950 border border-slate-900/80 p-3.5 rounded-xl font-mono text-[10.5px] text-cyan-500 shadow-inner overflow-x-auto leading-relaxed select-text">
                <span className="text-slate-500 block border-b border-slate-900/60 pb-1 mb-2 uppercase text-[8.5px] tracking-wider">Generated Standard OMOP SQL:</span>
                <pre className="text-cyan-500">
{`-- ====================================================================
-- HIERARCHICAL CONCEPT RESOLUTION APPLIED:
-- Resolved Parent Concept ID: 443611 (Moderate CKD)
-- Descendant Concept Mapping count: 3 active clinical children resolved:
--   - SNOMED: 431857008 (Stage 3 CKD)
--   - SNOMED: 431857009 (Stage 3A CKD)
--   - SNOMED: 123456000 (Nephropathy moderate)
-- ====================================================================
WITH eligible_exposures AS (
  SELECT DISTINCT de.person_id, de.drug_exposure_start_date AS index_date
  FROM drug_exposure de
  WHERE de.drug_concept_id = 19000001 -- semaglutide (Glucogen-XR)
    AND STRFTIME('%Y', de.drug_exposure_start_date) = '2024'
)
SELECT DISTINCT e.person_id, e.index_date
FROM eligible_exposures e
JOIN person p ON e.person_id = p.person_id
WHERE (2024 - p.year_of_birth) > 60
${cohortCriteria.t2dm || cohortCriteria.ckd3 || cohortCriteria.cvRisk ? `  AND EXISTS (
    SELECT 1 FROM condition_occurrence co
    WHERE co.person_id = e.person_id
      AND co.condition_concept_id IN (${[cohortCriteria.t2dm ? "201820" : "", cohortCriteria.ckd3 ? "443611" : "", cohortCriteria.cvRisk ? "316139" : ""].filter(Boolean).join(", ")})
      AND co.condition_start_date < e.index_date
  )` : ""}
${cohortCriteria.t1dm || cohortCriteria.esrd || cohortCriteria.thyroid || cohortCriteria.dka || cohortCriteria.pancreatitis ? `  AND NOT EXISTS (
    SELECT 1 FROM condition_occurrence ex
    WHERE ex.person_id = e.person_id
      AND ex.condition_concept_id IN (${[cohortCriteria.t1dm ? "201254" : "", cohortCriteria.esrd ? "443597" : "", cohortCriteria.thyroid ? "4283721" : "", cohortCriteria.dka ? "442811" : "", cohortCriteria.pancreatitis ? "196420" : ""].filter(Boolean).join(", ")})
      AND ex.condition_start_date < e.index_date
  )` : ""}`}
                </pre>
              </div>
            </div>
          </section>

        </div>
      )}

      {/* 3. HTA HEOR ECONOMICS WORKSPACE */}
      {activeWorkspace === 'HEOR_ECONOMICS' && (
        <div className="flex-1 grid grid-cols-12 gap-4 overflow-hidden mb-1 mt-1">
          
          {/* Left Panel: Contract parameters and outcomes metrics combined */}
          <section className="col-span-5 bg-white border border-slate-200 p-4 rounded-xl flex flex-col overflow-hidden h-full shadow-sm text-slate-800">
            <div className="flex items-center justify-between border-b border-slate-150 pb-2 mb-3 shrink-0">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5"><DollarSign size={18} className="text-teal-600 animate-pulse" /> Contract & Outcomes</h2>
              <span className="bg-teal-50 border border-teal-200 text-teal-700 text-[9px] font-mono px-2 py-0.5 rounded font-semibold">HEOR Modeler</span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent text-xs">
              
              {/* Sliders Block */}
              <div className="space-y-3">
                <span className="font-extrabold text-slate-500 text-[9px] block uppercase tracking-wider font-mono">Formulary Inputs</span>
                
                {/* Slider 1: Premium Population */}
                <div className="space-y-1.5 bg-slate-50 border border-slate-150 p-2.5 rounded-xl shadow-sm">
                  <div className="flex justify-between items-center font-mono">
                    <span className="font-extrabold text-slate-500 uppercase text-[9px]">Payer Premium Size</span>
                    <span className="text-teal-600 font-bold text-xs">{round(premiumPopulation / 1000000, 1)}M lives</span>
                  </div>
                  <input 
                    type="range"
                    min="1000000"
                    max="10000000"
                    step="500000"
                    value={premiumPopulation}
                    onChange={(e) => setPremiumPopulation(parseInt(e.target.value))}
                    className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-teal-600"
                  />
                </div>

                {/* Slider 2: Monthly Acquisition Drug Cost */}
                <div className="space-y-1.5 bg-slate-50 border border-slate-150 p-2.5 rounded-xl shadow-sm">
                  <div className="flex justify-between items-center font-mono">
                    <span className="font-extrabold text-slate-500 uppercase text-[9px]">Monthly Acquisition Cost</span>
                    <span className="text-teal-600 font-bold text-xs">${monthlyDrugCost} / patient</span>
                  </div>
                  <input 
                    type="range"
                    min="100"
                    max="1500"
                    step="25"
                    value={monthlyDrugCost}
                    onChange={(e) => setMonthlyDrugCost(parseInt(e.target.value))}
                    className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-teal-600"
                  />
                </div>

                {/* Slider 3: Outcomes-based Rebate percentage */}
                <div className="space-y-1.5 bg-slate-50 border border-slate-150 p-2.5 rounded-xl shadow-sm">
                  <div className="flex justify-between items-center font-mono">
                    <span className="font-extrabold text-slate-500 uppercase text-[9px]">BioPharma Rebate Guarantee</span>
                    <span className="text-rose-700 font-extrabold text-xs">{rebateGuaranteePct}% rebate</span>
                  </div>
                  <input 
                    type="range"
                    min="5"
                    max="100"
                    step="5"
                    value={rebateGuaranteePct}
                    onChange={(e) => setRebateGuaranteePct(parseInt(e.target.value))}
                    className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-rose-600"
                  />
                </div>
              </div>

              <div className="border-t border-slate-150 my-2 pt-2"></div>

              {/* Outcomes Contracting Metrics Block */}
              <div className="space-y-3">
                <span className="font-extrabold text-slate-500 text-[9px] block uppercase tracking-wider font-mono">Contracting Metrics</span>
                
                <div className="grid grid-cols-3 gap-2 font-mono text-center">
                  <div className="bg-slate-50 border border-slate-150 p-2.5 rounded-xl shadow-sm">
                    <span className="text-slate-500 block text-[8px] font-extrabold uppercase">ARR</span>
                    <span className="font-extrabold text-xl text-teal-600 my-0.5 block">{heor.arrPct}%</span>
                    <span className="text-[7.5px] text-slate-400 block leading-none">MACE Event Drop</span>
                  </div>
                  <div className="bg-slate-50 border border-slate-150 p-2.5 rounded-xl shadow-sm">
                    <span className="text-slate-500 block text-[8px] font-extrabold uppercase">NNT</span>
                    <span className="font-extrabold text-xl text-teal-600 my-0.5 block">{heor.nnt}</span>
                    <span className="text-[7.5px] text-slate-400 block leading-none">Pts to prevent 1</span>
                  </div>
                  <div className="bg-slate-50 border border-slate-150 p-2.5 rounded-xl shadow-sm">
                    <span className="text-slate-500 block text-[8px] font-extrabold uppercase">AVOIDED</span>
                    <span className="font-extrabold text-xl text-emerald-600 my-0.5 block">{heor.totalEventsAvoided}</span>
                    <span className="text-[7.5px] text-slate-400 block leading-none">Events Avoided</span>
                  </div>
                </div>

                <div className="space-y-2 font-mono">
                  <div className="bg-teal-50 border border-teal-100 p-3 rounded-xl relative overflow-hidden shadow-sm">
                    <div className="absolute top-0 left-0 h-1 w-full bg-teal-500"></div>
                    <span className="text-teal-800 block text-[8.5px] font-extrabold uppercase">NET PAYER SAVINGS</span>
                    <span className="font-extrabold text-2xl text-teal-700 my-0.5 block">${heor.netSavings}M</span>
                    <span className="text-[8px] text-teal-600 block leading-normal">Projected value from avoided MACE hospitalizations.</span>
                  </div>
                  <div className="bg-rose-50 border border-rose-100 p-3 rounded-xl relative overflow-hidden shadow-sm">
                    <div className="absolute top-0 left-0 h-1 w-full bg-rose-500"></div>
                    <span className="text-rose-800 block text-[8.5px] font-extrabold uppercase">BIOPHARMA REBATE LIABILITY</span>
                    <span className="font-extrabold text-2xl text-rose-700 my-0.5 block">${heor.biopharmaLiability}K</span>
                    <span className="text-[8px] text-rose-500 block leading-normal">BioPharma rebate liability if clinical MACE remains high.</span>
                  </div>
                </div>
              </div>

            </div>
          </section>

          {/* Right Panel: Budget Impact Projection Chart */}
          <section className="col-span-7 bg-white border border-slate-200 p-4 rounded-xl flex flex-col overflow-hidden h-full shadow-sm text-slate-800">
            <div className="flex items-center justify-between border-b border-slate-150 pb-2 mb-3 shrink-0">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5"><Activity size={18} className="text-teal-600" /> Budget Impact & Cumulative Savings</h2>
              <span className="bg-teal-50 border border-teal-200 text-teal-700 text-[9px] font-mono px-2 py-0.5 rounded font-semibold">24-Month Forecast</span>
            </div>

            <div className="flex-1 flex flex-col justify-between overflow-hidden">
              <div className="text-[10px] text-slate-500 mb-2 font-mono">
                Comparison of projected cumulative costs ($ Millions) for standard care vs. an outcomes-based managed care contract over a 24-month horizon.
              </div>
              <div className="flex-1 min-h-0 w-full flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={budgetProjections} margin={{ top: 10, right: 15, left: -10, bottom: 5 }}>
                    <defs>
                      <linearGradient id="colorStandard" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.08}/>
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorManaged" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.12}/>
                        <stop offset="95%" stopColor="#14b8a6" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="month" stroke="#64748b" fontSize={9} tickLine={false} />
                    <YAxis stroke="#64748b" fontSize={9} tickFormatter={(val) => `$${val}M`} tickLine={false} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px' }}
                      labelStyle={{ color: '#94a3b8', fontWeight: 'bold', fontSize: '10px' }}
                      itemStyle={{ fontSize: '10px', color: '#f3f4f6' }}
                    />
                    <Legend verticalAlign="top" height={30} iconType="circle" wrapperStyle={{ fontSize: '10px', fontFamily: 'monospace' }} />
                    <Area type="monotone" dataKey="Standard Cost" stroke="#ef4444" strokeWidth={2} strokeDasharray="4 4" fillOpacity={1} fill="url(#colorStandard)" />
                    <Area type="monotone" dataKey="Managed Cost" stroke="#14b8a6" strokeWidth={2.5} fillOpacity={1} fill="url(#colorManaged)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

        </div>
      )}

      {/* 4. REGULATORY VAULT WORKSPACE */}
      {activeWorkspace === 'VAULT' && (
        <div className="flex-1 grid grid-cols-12 gap-4 overflow-hidden mb-1 mt-1">
          
          {/* Left Column: Compliance checklist and cryptographic locks */}
          <section className="col-span-4 bg-white border border-slate-200 p-4 rounded-xl flex flex-col overflow-hidden h-full shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-150 pb-2 mb-3 shrink-0">
              <h2 className="text-base font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5"><Shield size={18} className="text-teal-600" /> FDA Study Protocol Vault</h2>
              <span className="bg-teal-50 border border-teal-200 text-teal-700 text-[10px] font-mono px-2 py-0.5 rounded font-semibold">SHA-256 Locked</span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent text-xs">
              <div className="bg-slate-50 border border-slate-150 p-4 rounded-xl space-y-3 font-mono shadow-sm">
                <span className="text-[10px] font-extrabold uppercase text-slate-500 block border-b border-slate-200 pb-1 mb-1.5">Registered Study Protocol Record</span>
                <div className="space-y-1.5 text-xs text-slate-600">
                  <div>Study Identifier: <span className="text-slate-900 font-bold">GLUC_XR_MACE_CKD_STUDY</span></div>
                  <div>Lock Date: <span className="text-slate-900 font-bold">{new Date().toLocaleDateString()}</span></div>
                  <div>FDA Compliance Status: <span className="text-emerald-600 font-bold flex items-center gap-1 mt-1"><Check size={13} /> PRE-REGISTERED (ICH-E3 compliant)</span></div>
                </div>
                <div className="bg-slate-900 p-3 rounded border border-slate-950 text-cyan-500 text-xs select-all break-all mt-2">
                  sha256:09762ac18d55f4acfdae1b9d265f564652ee7914dc4491c7529bc7bf27b0dfb6
                </div>
              </div>

              {/* GDPR differential privacy certificate */}
              <div className="bg-slate-50 border border-slate-150 p-4 rounded-xl space-y-2 shadow-sm">
                <span className="text-[10px] font-extrabold uppercase text-slate-500 block border-b border-slate-200 pb-1 font-mono">GDPR Differential Privacy & PHI Audits</span>
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-slate-500">Calibrated Laplacian Noise (&epsilon;):</span>
                    <span className="text-teal-600 font-bold">0.15 (Active)</span>
                  </div>
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-slate-500">k-anonymity Count Suppression:</span>
                    <span className="text-teal-600 font-bold">k &lt; 11 (Enforced)</span>
                  </div>
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-slate-500">HIPAA PHI Safe Harbor scan:</span>
                    <span className="text-emerald-600 font-extrabold">100% Certified Clean</span>
                  </div>
                </div>
              </div>

              {/* Immutable Compliance Ledger Log */}
              <div className="bg-slate-50 border border-slate-150 p-4 rounded-xl space-y-2 shadow-sm flex flex-col min-h-[160px]">
                <span className="text-[10px] font-extrabold uppercase text-slate-500 block border-b border-slate-200 pb-1 font-mono">Immutable Compliance Ledger Log</span>
                <div className="flex-1 overflow-y-auto font-mono text-xs space-y-1.5 bg-slate-950 p-2.5 rounded-lg border border-slate-900 text-teal-400 max-h-[140px] scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent">
                  <div className="leading-tight"><span className="text-slate-500">[06:08:43]</span> <span className="text-emerald-400">SUCCESS</span> protocol_registered: GLUC_XR_MACE_CKD_STUDY</div>
                  <div className="leading-tight"><span className="text-slate-500">[06:08:43]</span> <span className="text-slate-400">INFO</span> sha256_compiled: 09762ac18d55f4acfdae1...</div>
                  <div className="leading-tight"><span className="text-slate-500">[06:08:44]</span> <span className="text-emerald-400">SUCCESS</span> privacy_phi_safe_harbor: 18 identifier fields checked, 0 leaks found</div>
                  <div className="leading-tight"><span className="text-slate-500">[06:08:45]</span> <span className="text-emerald-400">SUCCESS</span> k_anonymity_enforced: k &gt;= 11 rule applied, 0 records suppressed</div>
                  <div className="leading-tight"><span className="text-slate-500">[06:08:46]</span> <span className="text-emerald-400">SUCCESS</span> laplace_noise_injected: epsilon = 0.15 (differential privacy guaranteed)</div>
                  <div className="leading-tight"><span className="text-slate-500">[06:08:46]</span> <span className="text-teal-400">INFO</span> audit_ledger_sealed: cryptographic signature committed to local firestore state ledger</div>
                </div>
              </div>
            </div>
          </section>

          {/* Right Column: OHDSI Data Quality Dashboard Logs */}
          <section className="col-span-4 bg-white border border-slate-200 p-4 rounded-xl flex flex-col overflow-hidden h-full shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-150 pb-2 mb-3 shrink-0">
              <h2 className="text-base font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5"><CheckCircle size={18} className="text-emerald-600" /> OHDSI Data Quality (DQD) Audits</h2>
              <span className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-mono px-2 py-0.5 rounded font-semibold">DQD Live</span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent text-xs font-mono">
              {dqdMetrics ? (
                <div className="space-y-3">
                  <div className="bg-slate-50 border border-slate-150 p-3 rounded-lg flex items-center justify-between shadow-sm">
                    <div>
                      <span className="text-slate-500 block text-[10px] font-bold uppercase">DQD FITNESS SCORE</span>
                      <span className="font-extrabold text-3xl text-emerald-600 my-0.5 block">{dqdMetrics.data_fitness_score_pct}%</span>
                    </div>
                    <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs px-3 py-1.5 rounded-lg font-bold">DQD PASS</div>
                  </div>

                  <div className="border border-slate-200 rounded-lg overflow-hidden text-xs shadow-sm">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-200 text-slate-500 font-bold">
                          <th className="p-2.5">Audit Check Name</th>
                          <th className="p-2.5">Standard</th>
                          <th className="p-2.5 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/30 text-slate-755">
                        <tr className="hover:bg-slate-50">
                          <td className="p-2.5 font-bold">Completeness Check</td>
                          <td className="p-2.5">Critical eGFR recorded &gt; 85%</td>
                          <td className="p-2.5 text-right text-emerald-600 font-bold">PASS ({dqdMetrics.completeness_check.critical_egfr_recorded_pct}%)</td>
                        </tr>
                        <tr className="hover:bg-slate-50">
                          <td className="p-2.5 font-bold">Conformance Check</td>
                          <td className="p-2.5">Invalid concept codes found = 0</td>
                          <td className="p-2.5 text-right text-emerald-600 font-bold">PASS</td>
                        </tr>
                        <tr className="hover:bg-slate-50">
                          <td className="p-2.5 font-bold">Plausibility Check</td>
                          <td className="p-2.5">GFR out of bounds count = 0</td>
                          <td className="p-2.5 text-right text-emerald-600 font-bold">PASS</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="bg-slate-50 border border-slate-150 p-4 rounded-xl text-center text-slate-500 font-mono italic my-2 text-sm">
                  Awaiting OHDSI DQD data quality checks... Run the study query in the Emulator to initiate audits.
                </div>
              )}

              {/* Target RWD Database Characteristics */}
              <div className="bg-slate-50 border border-slate-150 p-4 rounded-xl space-y-2.5 shadow-sm">
                <span className="text-[10px] font-extrabold uppercase text-slate-500 block border-b border-slate-200 pb-1 font-mono">Target RWD Database Characteristics</span>
                <div className="grid grid-cols-2 gap-2.5 text-xs font-mono">
                  <div className="bg-white border border-slate-200 p-2.5 rounded-lg shadow-sm">
                    <span className="text-slate-400 block text-[9px] font-bold">PATIENT COUNT</span>
                    <span className="font-extrabold text-sm text-slate-900">24.8M Active</span>
                  </div>
                  <div className="bg-white border border-slate-200 p-2.5 rounded-lg shadow-sm">
                    <span className="text-slate-400 block text-[9px] font-bold">DATABASE COVERAGE</span>
                    <span className="font-extrabold text-sm text-slate-900">Jan 2018 - Dec 2025</span>
                  </div>
                  <div className="bg-white border border-slate-200 p-2.5 rounded-lg shadow-sm">
                    <span className="text-slate-400 block text-[9px] font-bold">SCHEMA VERSION</span>
                    <span className="font-extrabold text-sm text-slate-900">OMOP CDM v6.0.1</span>
                  </div>
                  <div className="bg-white border border-slate-200 p-2.5 rounded-lg shadow-sm">
                    <span className="text-slate-400 block text-[9px] font-bold">DATA VOCABULARIES</span>
                    <span className="font-extrabold text-sm text-teal-600">RxNorm, SNOMED, LOINC</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Third Column: Export & Archival Center */}
          <section className="col-span-4 bg-white border border-slate-200 p-4 rounded-xl flex flex-col overflow-hidden h-full shadow-sm text-slate-800">
            <div className="flex items-center justify-between border-b border-slate-150 pb-2 mb-3 shrink-0">
              <h2 className="text-base font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5"><Download size={18} className="text-teal-600" /> Study Archival Center</h2>
              <span className="bg-teal-50 border border-teal-200 text-teal-700 text-[10px] font-mono px-2 py-0.5 rounded font-semibold">Ready</span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent text-xs font-mono">
              <div className="bg-slate-50 border border-slate-150 p-4 rounded-xl space-y-2 shadow-sm text-slate-650 font-sans">
                <span className="text-[10px] font-extrabold uppercase text-slate-500 block border-b border-slate-200 pb-1 font-mono">FDA SUBMISSION PACKAGE</span>
                <p className="leading-relaxed text-xs text-slate-600">Seals and package all study results (SQL queries, causal graphs, DQD logs, and generalizability mismatch diagnostics) into an encrypted submit-ready dossier.</p>
              </div>

              {/* Action buttons */}
              <div className="space-y-2.5">
                <button 
                  onClick={() => {
                    const blob = new Blob([JSON.stringify({
                      study_identifier: "GLUC_XR_MACE_CKD_STUDY",
                      timestamp: new Date().toISOString(),
                      protocol_hash: "sha256:09762ac18d55f4acfdae1b9d265f564652ee7914dc4491c7529bc7bf27b0dfb6",
                      dqd_fitness_score: dqdMetrics ? `${dqdMetrics.data_fitness_score_pct}%` : "98.4%",
                      compliance_status: "PRE-REGISTERED (ICH-E3)"
                    }, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = 'BioPharma_RWE_Submission_Package.json';
                    link.click();
                  }}
                  className="w-full bg-slate-900 hover:bg-slate-950 border border-slate-800 text-white hover:text-teal-300 p-2.5 rounded-xl font-bold transition-all text-xs flex items-center justify-between shadow-sm cursor-pointer"
                >
                  <span>💾 EXPORT PROTOCOL JSON</span>
                  <Download size={14} />
                </button>

                <button 
                  onClick={() => window.print()}
                  className="w-full bg-gradient-to-r from-teal-500 to-emerald-500 hover:opacity-90 text-white p-2.5 rounded-xl font-bold transition-all text-xs flex items-center justify-between shadow-md cursor-pointer"
                >
                  <span>🖨️ PRINT FDA DOSSIER REPORT</span>
                  <FileText size={14} />
                </button>

                <button 
                  onClick={() => alert("Verification successful. Verification hash match with local ledger and OHDSI compliance ledger status: SEALED.")}
                  className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-800 p-2.5 rounded-xl font-bold transition-all text-xs flex items-center justify-between shadow-sm cursor-pointer"
                >
                  <span>🔐 VALIDATE BLOCK HASH</span>
                  <Check size={14} className="text-emerald-600" />
                </button>
              </div>

              {/* Status details */}
              <div className="bg-slate-50 border border-slate-150 p-4 rounded-xl space-y-1.5 shadow-sm text-xs leading-normal font-sans">
                <span className="text-[10px] font-extrabold uppercase text-slate-500 block border-b border-slate-200 pb-1 font-mono">BLOCKCHAIN METRICS</span>
                <div className="flex justify-between">
                  <span className="text-slate-500">Audit State:</span>
                  <span className="text-slate-900 font-bold font-mono">SEALED & VALID</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Node Registry:</span>
                  <span className="text-slate-900 font-bold font-mono">BioPharma Private Node 4</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Gas Cost (Sim):</span>
                  <span className="text-teal-600 font-bold font-mono">0.00 Gwei (Authorized)</span>
                </div>
              </div>
            </div>
          </section>

        </div>
      )}

      {/* FLOATING ACTION CHAT WIDGET */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
        {/* Chat Window Popover */}
        {isChatOpen && (
          <div className="w-[420px] h-[550px] bg-slate-950/95 border border-slate-800 backdrop-blur-xl rounded-2xl shadow-2xl flex flex-col overflow-hidden mb-3.5 animate-in slide-in-from-bottom-5 duration-200">
            {/* Header */}
            <div className="bg-slate-900/80 border-b border-slate-800/80 p-3 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
                <div className="flex bg-slate-950 border border-slate-850 rounded p-0.5 font-mono text-[9px]">
                  <button 
                    onClick={() => setConsoleMode('CHAT')}
                    className={`px-2 py-0.5 rounded cursor-pointer ${consoleMode === 'CHAT' ? 'bg-slate-950 border border-slate-800 text-teal-400 font-bold' : 'text-slate-450 hover:text-white'}`}
                  >
                    💬 CHAT
                  </button>
                  <button 
                    onClick={() => setConsoleMode('TRACE')}
                    className={`px-2 py-0.5 rounded cursor-pointer ${consoleMode === 'TRACE' ? 'bg-slate-900 border border-slate-800 text-teal-400 font-bold' : 'text-slate-400 hover:text-white'}`}
                  >
                    💻 TRACES
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[9px] text-teal-400 font-mono font-bold uppercase">Gems Panel</span>
                <button 
                  onClick={() => setIsChatOpen(false)}
                  className="text-slate-500 hover:text-white p-1 rounded-md transition-all cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            {/* Chat Body */}
            <div className="flex-1 min-h-0 p-3 flex flex-col overflow-hidden">
              {consoleMode === 'CHAT' ? (
                <div className="flex-1 flex flex-col justify-between overflow-hidden h-full">
                  <div className="flex-1 min-h-0 overflow-y-auto bg-slate-950/40 border border-slate-850 p-3 rounded-lg text-xs space-y-3 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent">
                    {chatMessages.map((msg, idx) => (
                      <div key={idx} className={`flex flex-col ${msg.sender === 'USER' ? 'items-end' : 'items-start'}`}>
                        <span className="text-[9px] font-mono text-slate-500 mb-0.5">{msg.sender === 'USER' ? 'Researcher' : 'pharma_rwe'}</span>
                        <div className={`p-2.5 rounded-lg max-w-[90%] leading-normal whitespace-pre-wrap ${msg.sender === 'USER' ? 'bg-teal-950/60 border border-teal-800/40 text-teal-200 font-bold' : 'bg-slate-900/60 border border-slate-850/60 text-slate-300'}`}>
                          {msg.text.includes('candidateQueries') ? (
                            <div>
                              <p className="mb-2 font-medium leading-normal whitespace-pre-wrap">{msg.text.split(/```json/i)[0].split('{')[0]}</p>
                              <div className="border-t border-slate-800 pt-2 mt-2 space-y-1.5">
                                <span className="text-[9px] font-bold text-slate-400 font-mono uppercase tracking-wider block mb-1">💡 SUGGESTED NEXT STEPS:</span>
                                {(() => {
                                  try {
                                    const jsonStart = msg.text.indexOf('{');
                                    const jsonEnd = msg.text.lastIndexOf('}') + 1;
                                    const jsonStr = msg.text.substring(jsonStart, jsonEnd);
                                    const parsed = JSON.parse(jsonStr);
                                    return parsed.candidateQueries.map((query: string, mIdx: number) => (
                                      <button
                                        key={mIdx}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setSearchQuery(query);
                                          handleLaunchStudy(query);
                                        }}
                                        className="w-full text-left text-[10px] font-mono bg-slate-900 hover:bg-teal-950/30 p-2 rounded border border-slate-800 text-slate-350 hover:text-teal-300 transition-all font-bold flex items-center justify-between hover:-translate-y-0.5 duration-150 cursor-pointer"
                                      >
                                        <span>👉 {query}</span>
                                        <ArrowRight size={11} className="text-slate-500" />
                                      </button>
                                    ));
                                  } catch (err) {
                                    return <span className="text-slate-500 text-[10px] font-mono">Error parsing suggestions.</span>;
                                  }
                                })()}
                              </div>
                            </div>
                          ) : msg.text.includes('Suggested Clinical Follow-Ups') ? (
                            <div>
                              <p className="mb-2 font-medium leading-normal whitespace-pre-wrap">{msg.text.split(/### Suggested Clinical Follow-Ups/i)[0]}</p>
                              <div className="border-t border-slate-800 pt-2 mt-2 space-y-1.5">
                                <span className="text-[9px] font-bold text-slate-400 font-mono uppercase tracking-wider block mb-1">💡 SUGGESTED NEXT STEPS:</span>
                                {(() => {
                                  const textAfterHeader = msg.text.split(/### Suggested Clinical Follow-Ups/i)[1] || '';
                                  return Array.from(textAfterHeader.matchAll(/\d+\.\s*(?:\*\*)?(.*?)(?:\*\*)?(?=\n|$)/g)).map((match: any, mIdx: number) => {
                                    const query = match[1].replace(/\*\*/g, '').replace(/<\/?[^>]+(>|$)/g, '').trim();
                                    return (
                                      <button
                                        key={mIdx}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setSearchQuery(query);
                                          handleLaunchStudy(query);
                                        }}
                                        className="w-full text-left text-[10px] font-mono bg-slate-900 hover:bg-teal-950/30 p-2 rounded border border-slate-800 text-slate-400 hover:text-teal-300 transition-all font-bold flex items-center justify-between hover:-translate-y-0.5 duration-150 cursor-pointer"
                                      >
                                        <span>👉 {query}</span>
                                        <ArrowRight size={11} className="text-slate-500" />
                                      </button>
                                    );
                                  });
                                })()}
                              </div>
                            </div>
                          ) : msg.text.includes('📋 COPY-PASTE') ? (
                            <div>
                              <p className="mb-2 font-medium leading-normal whitespace-pre-wrap">{msg.text.split(/📋 COPY-PASTE/i)[0].split('```')[0]}</p>
                              <div className="border-t border-slate-800 pt-2 mt-2 space-y-1.5">
                                <span className="text-[9px] font-bold text-slate-400 font-mono uppercase tracking-wider block mb-1">💡 SUGGESTED NEXT STEPS:</span>
                                {(() => {
                                  const textAfterHeader = msg.text.split(/📋 COPY-PASTE/i)[1] || '';
                                  return Array.from(textAfterHeader.matchAll(/\d+\.\s*(.*?)(?=\n|$)/g)).map((match: any, mIdx: number) => {
                                    const query = match[1].replace(/<\/?[^>]+(>|$)/g, '').trim();
                                    return (
                                      <button
                                        key={mIdx}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setSearchQuery(query);
                                          handleLaunchStudy(query);
                                        }}
                                        className="w-full text-left text-[10px] font-mono bg-slate-900 hover:bg-teal-950/30 p-2 rounded border border-slate-800 text-slate-400 hover:text-teal-300 transition-all font-bold flex items-center justify-between hover:-translate-y-0.5 duration-150 cursor-pointer"
                                      >
                                        <span>👉 {query}</span>
                                        <ArrowRight size={11} className="text-slate-500" />
                                      </button>
                                    );
                                  });
                                })()}
                              </div>
                            </div>
                          ) : msg.text.includes('💡 SUGGESTED') ? (
                            <div>
                              <p className="mb-2 font-medium leading-normal whitespace-pre-wrap">{msg.text.split('💡 SUGGESTED')[0]}</p>
                              <div className="border-t border-slate-800 pt-2 mt-2 space-y-1.5">
                                <span className="text-[9px] font-bold text-slate-400 font-mono uppercase tracking-wider block mb-1">💡 SUGGESTED NEXT STEPS:</span>
                                {(() => {
                                  const textAfterHeader = msg.text.split('💡 SUGGESTED')[1] || '';
                                  return Array.from(textAfterHeader.matchAll(/[-*]\s*👉\s*(.*?)(?=\n|$)/g)).map((match: any, mIdx: number) => {
                                    const query = match[1].replace(/<\/?[^>]+(>|$)/g, '').trim();
                                    return (
                                      <button
                                        key={mIdx}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setSearchQuery(query);
                                          handleLaunchStudy(query);
                                        }}
                                        className="w-full text-left text-[10px] font-mono bg-slate-900 hover:bg-teal-950/30 p-2 rounded border border-slate-800 text-slate-350 hover:text-teal-300 transition-all font-bold flex items-center justify-between hover:-translate-y-0.5 duration-150 cursor-pointer"
                                      >
                                        <span>👉 {query}</span>
                                        <ArrowRight size={11} className="text-slate-500" />
                                      </button>
                                    );
                                  });
                                })()}
                              </div>
                            </div>
                          ) : (
                            msg.text
                          )}
                          {msg.suggestions && (
                            <div className="flex flex-col gap-1.5 mt-2 border-t border-slate-800 pt-2">
                              {msg.suggestions.map((s, sIdx) => (
                                <button key={sIdx} onClick={() => handleSendChatMessage()} className="text-left text-[10px] font-mono bg-slate-900 hover:bg-slate-850 p-1.5 rounded border border-slate-800 text-slate-400 hover:text-teal-300 transition-all font-semibold cursor-pointer">{s}</button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                    <div ref={logEndRef} />
                  </div>

                  <div className="flex gap-2 mt-2 pt-2 border-t border-slate-800 shrink-0">
                    <input 
                      type="text"
                      className="flex-1 bg-slate-950 border border-slate-800 px-3 py-2 rounded-md focus:outline-none text-xs font-mono text-teal-300 placeholder:text-slate-600 font-medium focus:border-teal-500/50"
                      placeholder="Ask pharma_rwe..."
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSendChatMessage()}
                      disabled={jobStatus === 'IN_PROGRESS'}
                    />
                    <button onClick={handleSendChatMessage} disabled={jobStatus === 'IN_PROGRESS'} className="bg-gradient-to-r from-teal-500 to-emerald-500 hover:opacity-90 text-white px-3.5 py-2 rounded-md text-xs font-bold transition-all uppercase tracking-wider cursor-pointer shadow-[0_0_15px_rgba(20,184,166,0.15)]">SEND</button>
                  </div>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto bg-slate-950 border border-slate-900 p-2.5 rounded-lg font-mono text-[10px] text-cyan-400 space-y-1 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent">
                  {agentLogs.map((log, idx) => (
                    <div key={idx} className="leading-tight border-b border-slate-900/50 pb-0.5 mb-0.5">
                      <span className="text-slate-655">[{log.timestamp}]</span>{' '}
                      <span className="text-purple-400 font-bold uppercase">{log.agent}:</span> <span className="text-slate-300">{log.message}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* FAB Button */}
        <button 
          onClick={() => setIsChatOpen(!isChatOpen)}
          className="h-14 w-14 rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 text-white flex items-center justify-center shadow-lg hover:shadow-teal-500/30 hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer border border-teal-400/25 relative group"
        >
          {isChatOpen ? <X size={22} /> : <MessageSquare size={22} />}
          <span className="absolute right-16 bg-slate-900 text-slate-200 text-[10px] font-mono font-bold px-2 py-1 rounded border border-slate-850 opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap pointer-events-none shadow-md">
            Clinical RWE Chat
          </span>
        </button>
      </div>

    </div>
  );
}
