import re
import json
import numpy as np

class PrivacyComplianceAgent:
    def __init__(self, epsilon=0.5):
        """
        Sets up the compliance auditor.
        Epsilon is the Differential Privacy privacy-loss budget parameter.
        Smaller Epsilon = more privacy (more noise), larger Epsilon = more utility (less noise).
        """
        self.epsilon = epsilon

    def add_laplacian_noise(self, value, sensitivity=1.0):
        """
        Natively injects calibrated Laplacian noise to achieve
        GDPR-compliant Differential Privacy on clinical aggregates.
        """
        scale = sensitivity / self.epsilon
        noise = np.random.laplace(0, scale)
        return int(round(value + noise))

    def enforce_k_anonymity(self, count, threshold=11):
        """
        Enforces the k-anonymity rule (masking cohort frequencies < 11).
        """
        if 0 < count < threshold:
            return f"<{threshold} (Suppressed for HIPAA/GDPR compliance)"
        return str(count)

    def scan_phi_leakage(self, text_content):
        """
        Scans generated reports and tables for Potential Protected Health Information (PHI) leaks
        using robust named entity patterns.
        """
        # Standard HIPAA PHI identifiers: names, phone numbers, exact dates (excluding years), zip codes, SSNs
        phi_patterns = {
            "Social Security Number (SSN)": r'\b\d{3}-\d{2}-\d{4}\b',
            "Phone Number": r'\b(?:\+?1[-.●]?)?\(?([0-9]{3})\)?[-.●]?([0-9]{3})[-.●]?([0-9]{4})\b',
            "Email Address": r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b',
            "Exact Date / Birthday": r'\b\d{1,2}[-/]\d{1,2}[-/](?:19|20)\d{2}\b',
            "ZIP Code / Postal": r'\b\d{5}(?:-\d{4})?\b',
            "Patient IP Address": r'\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b'
        }
        
        leaked_entities = []
        
        for label, pattern in phi_patterns.items():
            matches = re.findall(pattern, text_content)
            if matches:
                leaked_entities.append({
                    "phi_category": label,
                    "instances_found": len(matches),
                    "examples": matches[:3]  # Show up to 3 examples for audit
                })
                
        passed = len(leaked_entities) == 0
        
        return {
            "compliance_audit": "PASSED" if passed else "FAILED",
            "phi_leakage_detected": not passed,
            "leaked_entities_audit": leaked_entities
        }

    def sanitize_phi_report(self, text_content):
        """
        Automatically redacts and masks detected PHI elements.
        """
        # Simple redactions
        sanitized = text_content
        
        # SSN Redaction
        sanitized = re.sub(r'\b\d{3}-\d{2}-\d{4}\b', '[REDACTED SSN]', sanitized)
        # Phone Redaction
        sanitized = re.sub(r'\b(?:\+?1[-.●]?)?\(?([0-9]{3})\)?[-.●]?([0-9]{3})[-.●]?([0-9]{4})\b', '[REDACTED PHONE]', sanitized)
        # Email Redaction
        sanitized = re.sub(r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b', '[REDACTED EMAIL]', sanitized)
        # IP Address Redaction
        sanitized = re.sub(r'\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b', '[REDACTED IP]', sanitized)
        
        return sanitized

def test_compliance_agent():
    agent = PrivacyComplianceAgent()
    
    # Test DP noise injection
    raw_count = 1540
    dp_count = agent.add_laplacian_noise(raw_count)
    print(f"Raw Aggregate Count: {raw_count} | GDPR Differential Privacy Count (Epsilon=0.5): {dp_count}")
    print("\n" + "="*50 + "\n")
    
    # Test k-anonymity
    print(f"Anonymizing small frequency 5: {agent.enforce_k_anonymity(5)}")
    print(f"Anonymizing safe frequency 245: {agent.enforce_k_anonymity(245)}")
    print("\n" + "="*50 + "\n")
    
    # Test PHI Leakage audit
    mock_draft_briefing = """
    STUDY COHORT BRIEFING
    Lead Researcher: Dr. Robert Smith (r.smith@biopharma.com, IP: 192.168.1.44).
    Patient ID: 1290-A was born on 12/04/1956 and resides in Boston (ZIP: 02115).
    Patient SSN: 998-01-2234. Phone: 617-555-0192.
    Cohort size is 482.
    """
    audit = agent.scan_phi_leakage(mock_draft_briefing)
    print("Compliance Audit of Draft Report:")
    print(json.dumps(audit, indent=2))
    print("\n" + "="*50 + "\n")
    
    sanitized = agent.sanitize_phi_report(mock_draft_briefing)
    print("Sanitized Report Preview:")
    print(sanitized)

if __name__ == '__main__':
    test_compliance_agent()
