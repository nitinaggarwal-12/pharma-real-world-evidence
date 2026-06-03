from pharma_agent.biostats_agent import RWEBiostatisticsAgent
import json

agent = RWEBiostatisticsAgent()

print("PANCREATITIS STUDY:")
res_pan = agent.execute_biostats_study(study_name="GLUC_XR_MACE_PANCREATITIS_STUDY")
print(f"Cox HR: {res_pan['causal_impact']['hazard_ratio']}")

print("\nRECRUITMENT GAIN STUDY:")
res_rec = agent.execute_biostats_study(study_name="GLUC_XR_RECRUITMENT_GAIN_STUDY")
print(f"Cox HR: {res_rec['causal_impact']['hazard_ratio']}")
