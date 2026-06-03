import sqlite3
import os
import random
import numpy as np
from datetime import datetime, timedelta

# Ensure output directories exist
os.makedirs('/Users/nitinagga/Documents/pharma-rwe-ge/app', exist_ok=True)
DB_PATH = '/Users/nitinagga/Documents/pharma-rwe-ge/app/rwe_sandbox.db'

# Set seed for reproducibility
random.seed(42)
np.random.seed(42)

def create_database():
    if os.path.exists(DB_PATH):
        os.remove(DB_PATH)
        
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    # 1. Concept Table
    cursor.execute('''
        CREATE TABLE concept (
            concept_id INTEGER PRIMARY KEY,
            concept_name TEXT NOT NULL,
            domain_id TEXT NOT NULL,
            vocabulary_id TEXT NOT NULL,
            concept_code TEXT NOT NULL
        )
    ''')
    
    # 2. Person Table
    cursor.execute('''
        CREATE TABLE person (
            person_id INTEGER PRIMARY KEY,
            gender_concept_id INTEGER NOT NULL,
            year_of_birth INTEGER NOT NULL,
            race_concept_id INTEGER NOT NULL,
            ethnicity_concept_id INTEGER NOT NULL,
            socio_economic_index REAL NOT NULL
        )
    ''')
    
    # 3. Condition Occurrence Table
    cursor.execute('''
        CREATE TABLE condition_occurrence (
            condition_occurrence_id INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id INTEGER NOT NULL,
            condition_concept_id INTEGER NOT NULL,
            condition_start_date TEXT NOT NULL,
            FOREIGN KEY(person_id) REFERENCES person(person_id)
        )
    ''')
    
    # 4. Drug Exposure Table
    cursor.execute('''
        CREATE TABLE drug_exposure (
            drug_exposure_id INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id INTEGER NOT NULL,
            drug_concept_id INTEGER NOT NULL,
            drug_exposure_start_date TEXT NOT NULL,
            drug_exposure_end_date TEXT,
            FOREIGN KEY(person_id) REFERENCES person(person_id)
        )
    ''')
    
    # 5. Measurement Table
    cursor.execute('''
        CREATE TABLE measurement (
            measurement_id INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id INTEGER NOT NULL,
            measurement_concept_id INTEGER NOT NULL,
            measurement_date TEXT NOT NULL,
            value_as_number REAL NOT NULL,
            FOREIGN KEY(person_id) REFERENCES person(person_id)
        )
    ''')
    
    # 6. Outcome Events Table (24-Month Cardiovascular MACE)
    cursor.execute('''
        CREATE TABLE outcome_events (
            outcome_id INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id INTEGER NOT NULL,
            outcome_concept_id INTEGER NOT NULL,
            event_date TEXT,
            event_occurred INTEGER NOT NULL, -- 1: Yes, 0: Censored
            days_to_event INTEGER NOT NULL,
            FOREIGN KEY(person_id) REFERENCES person(person_id)
        )
    ''')
    
    # 7. Concept Cache Table (Semantic Vocab Interceptor Caching)
    cursor.execute('''
        CREATE TABLE concept_cache (
            search_term TEXT PRIMARY KEY,
            concept_id INTEGER NOT NULL,
            concept_name TEXT NOT NULL,
            domain_id TEXT NOT NULL,
            vocabulary_id TEXT NOT NULL,
            concept_code TEXT NOT NULL
        )
    ''')
    
    # Seed Standard Vocabularies
    concepts = [
        (19000001, 'Glucogen-XR (Semaglutide XR)', 'Drug', 'RxNorm', '2104828'),
        (19000002, 'Standard GLP-1 Comparator (Dulaglutide)', 'Drug', 'RxNorm', '2104829'),
        (201820, 'Type 2 Diabetes Mellitus', 'Condition', 'SNOMED', '422255001'),
        (443611, 'Chronic Kidney Disease Stage 3', 'Condition', 'SNOMED', '431857008'),
        (442811, 'Diabetic Ketoacidosis', 'Condition', 'SNOMED', '422455009'),
        (435612, 'Acute Pancreatitis', 'Condition', 'SNOMED', '415412001'),
        (3016723, 'Estimated Glomerular Filtration Rate (eGFR)', 'Measurement', 'LOINC', '62238-1'),
        (3004410, 'Hemoglobin A1c/Hemoglobin.total', 'Measurement', 'LOINC', '4548-4'),
        (3022891, 'Major Adverse Cardiovascular Event (MACE)', 'Observation', 'MedDRA', '10028891')
    ]
    
    cursor.executemany('INSERT INTO concept VALUES (?, ?, ?, ?, ?)', concepts)
    
    # Pre-seed Concept Cache to serve instant lookups (Super-fast PERFORMANCE)
    concept_cache_seeds = [
        ('glucogen-xr', 19000001, 'Glucogen-XR (Semaglutide XR)', 'Drug', 'RxNorm', '2104828'),
        ('semaglutide', 19000001, 'Glucogen-XR (Semaglutide XR)', 'Drug', 'RxNorm', '2104828'),
        ('dulaglutide', 19000002, 'Standard GLP-1 Comparator (Dulaglutide)', 'Drug', 'RxNorm', '2104829'),
        ('diabetes', 201820, 'Type 2 Diabetes Mellitus', 'Condition', 'SNOMED', '422255001'),
        ('t2dm', 201820, 'Type 2 Diabetes Mellitus', 'Condition', 'SNOMED', '422255001'),
        ('kidney disease', 443611, 'Chronic Kidney Disease Stage 3', 'Condition', 'SNOMED', '431857008'),
        ('ckd 3', 443611, 'Chronic Kidney Disease Stage 3', 'Condition', 'SNOMED', '431857008'),
        ('pancreatitis', 435612, 'Acute Pancreatitis', 'Condition', 'SNOMED', '415412001'),
        ('dka', 442811, 'Diabetic Ketoacidosis', 'Condition', 'SNOMED', '422455009')
    ]
    cursor.executemany('INSERT INTO concept_cache VALUES (?, ?, ?, ?, ?, ?)', concept_cache_seeds)
    
    conn.commit()
    conn.close()
    print("Database tables created and vocabularies seeded.")

def seed_patient_data(num_patients=1000):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    persons = []
    conditions = []
    drugs = []
    measurements = []
    outcomes = []
    
    base_date = datetime(2024, 1, 1)
    
    for pid in range(1, num_patients + 1):
        # Demographics
        gender = random.choice([8507, 8532])  # 8507: Male, 8532: Female
        yob = random.randint(1944, 1964)     # Age 60-80
        race = random.choice([8527, 8515, 8516]) # White, Black, Asian
        ethnicity = random.choice([38003563, 38003564])
        sdoh = random.uniform(0.1, 0.9)       # Socioeconomic Index
        
        persons.append((pid, gender, yob, race, ethnicity, sdoh))
        
        # Every patient has baseline T2DM
        t2dm_start = base_date - timedelta(days=random.randint(1800, 3600))
        conditions.append((pid, 201820, t2dm_start.strftime('%Y-%m-%d')))
        
        # 85% of patients have CKD Stage 3
        has_ckd = random.random() < 0.85
        if has_ckd:
            ckd_start = base_date - timedelta(days=random.randint(180, 720))
            conditions.append((pid, 443611, ckd_start.strftime('%Y-%m-%d')))
            
        # Small percentages of DKA & Pancreatitis exclusions (for testing cohort exclusions)
        if random.random() < 0.02:
            conditions.append((pid, 442811, (base_date - timedelta(days=300)).strftime('%Y-%m-%d')))
        if random.random() < 0.01:
            conditions.append((pid, 435612, (base_date - timedelta(days=150)).strftime('%Y-%m-%d')))
            
        # Drug Assignment (50% Glucogen-XR, 50% standard GLP-1 Comparator)
        is_treated = random.random() < 0.5
        drug_id = 19000001 if is_treated else 19000002
        
        # Baseline wash-out logic: Everyone initiates on index date (base_date + random offset)
        index_offset = random.randint(0, 90)
        index_date = base_date + timedelta(days=index_offset)
        end_date = index_date + timedelta(days=730)  # 2-year follow-up
        
        drugs.append((pid, drug_id, index_date.strftime('%Y-%m-%d'), end_date.strftime('%Y-%m-%d')))
        
        # Measurements: Baseline eGFR and HbA1c (taken 30 days prior to drug index date)
        meas_date = index_date - timedelta(days=random.randint(5, 30))
        
        # eGFR baseline distribution (differing slightly to allow propensity scoring variables)
        if is_treated:
            # Treated arm: mean eGFR = 43, mean HbA1c = 8.5%
            egfr = np.random.normal(43.5, 6.0)
            hba1c = np.random.normal(8.5, 1.0)
        else:
            # Control arm: mean eGFR = 45, mean HbA1c = 8.2%
            egfr = np.random.normal(45.0, 6.5)
            hba1c = np.random.normal(8.2, 1.1)
            
        # bound realistically
        egfr = max(15.0, min(egfr, 89.0))
        hba1c = max(5.5, min(hba1c, 13.0))
        
        measurements.append((pid, 3016723, meas_date.strftime('%Y-%m-%d'), egfr))
        measurements.append((pid, 3004410, meas_date.strftime('%Y-%m-%d'), hba1c))
        
        # Cardiovascular Outcomes (24-Month Survival Probability Simulation)
        # Glucogen-XR cohort has a mock 22% cardiovascular relative risk reduction (HR ≈ 0.78)
        # We model this using survival random simulation:
        # Event rate for untreated is higher than treated
        lambda_untreated = 0.00025  # Baseline daily MACE hazard rate
        lambda_treated = lambda_untreated * 0.78
        
        hazard_rate = lambda_treated if is_treated else lambda_untreated
        
        # Simulate survival days
        survival_days = int(np.random.exponential(1 / hazard_rate))
        
        if survival_days < 730:
            # Event occurred within 2 years
            event_occurred = 1
            days_to_event = survival_days
            event_date = index_date + timedelta(days=days_to_event)
            outcomes.append((pid, 3022891, event_date.strftime('%Y-%m-%d'), event_occurred, days_to_event))
        else:
            # Censored at 2 years (No MACE occurred)
            event_occurred = 0
            days_to_event = 730
            outcomes.append((pid, 3022891, None, event_occurred, days_to_event))
            
    cursor.executemany('INSERT INTO person VALUES (?, ?, ?, ?, ?, ?)', persons)
    cursor.executemany('INSERT INTO condition_occurrence (person_id, condition_concept_id, condition_start_date) VALUES (?, ?, ?)', conditions)
    cursor.executemany('INSERT INTO drug_exposure (person_id, drug_concept_id, drug_exposure_start_date, drug_exposure_end_date) VALUES (?, ?, ?, ?)', drugs)
    cursor.executemany('INSERT INTO measurement (person_id, measurement_concept_id, measurement_date, value_as_number) VALUES (?, ?, ?, ?)', measurements)
    cursor.executemany('INSERT INTO outcome_events (person_id, outcome_concept_id, event_date, event_occurred, days_to_event) VALUES (?, ?, ?, ?, ?)', outcomes)
    
    conn.commit()
    conn.close()
    print(f"Simulated Patient Registry complete: {num_patients} patients generated and indexed under OMOP CDM.")

if __name__ == '__main__':
    create_database()
    seed_patient_data()
