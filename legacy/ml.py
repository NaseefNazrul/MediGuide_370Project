from transformers import pipeline

MODEL_NAME = "shanover/symps_disease_bert_v3_c41"

# Fallback map in case the model returns LABEL_0..LABEL_40 instead of disease names
LABEL_ID_TO_DISEASE: dict[str, str] = {
    "LABEL_0": "(vertigo) paroxysmal positional vertigo",
    "LABEL_1": "aids",
    "LABEL_2": "acne",
    "LABEL_3": "alcoholic hepatitis",
    "LABEL_4": "allergy",
    "LABEL_5": "arthritis",
    "LABEL_6": "bronchial asthma",
    "LABEL_7": "cervical spondylosis",
    "LABEL_8": "chicken pox",
    "LABEL_9": "chronic cholestasis",
    "LABEL_10": "common cold",
    "LABEL_11": "dengue",
    "LABEL_12": "diabetes",
    "LABEL_13": "dimorphic hemorrhoids (piles)",
    "LABEL_14": "drug reaction",
    "LABEL_15": "fungal infection",
    "LABEL_16": "gerd",
    "LABEL_17": "gastroenteritis",
    "LABEL_18": "heart attack",
    "LABEL_19": "hepatitis b",
    "LABEL_20": "hepatitis c",
    "LABEL_21": "hepatitis d",
    "LABEL_22": "hepatitis e",
    "LABEL_23": "hypertension",
    "LABEL_24": "hyperthyroidism",
    "LABEL_25": "hypoglycemia",
    "LABEL_26": "hypothyroidism",
    "LABEL_27": "impetigo",
    "LABEL_28": "jaundice",
    "LABEL_29": "malaria",
    "LABEL_30": "migraine",
    "LABEL_31": "osteoarthritis",
    "LABEL_32": "paralysis (brain hemorrhage)",
    "LABEL_33": "peptic ulcer disease",
    "LABEL_34": "pneumonia",
    "LABEL_35": "psoriasis",
    "LABEL_36": "tuberculosis",
    "LABEL_37": "typhoid",
    "LABEL_38": "urinary tract infection",
    "LABEL_39": "varicose veins",
    "LABEL_40": "hepatitis a",
}

# Update the VALUES on the right to match your Doctor_specialization.specialization column
DISEASE_TO_SPECIALIZATION: dict[str, str] = {
    "(vertigo) paroxysmal positional vertigo": "ENT Specialist",
    "aids": "Infectious Disease Specialist",
    "acne": "Dermatologist",
    "alcoholic hepatitis": "Hepatologist",
    "allergy": "Allergist / Immunologist",
    "arthritis": "Rheumatologist",
    "bronchial asthma": "Pulmonologist",
    "cervical spondylosis": "Orthopedist",
    "chicken pox": "General Physician",
    "chronic cholestasis": "Hepatologist",
    "common cold": "General Physician",
    "dengue": "Internal Medicine",
    "diabetes": "Endocrinologist",
    "dimorphic hemorrhoids (piles)": "Gastroenterologist",
    "drug reaction": "Allergist / Immunologist",
    "fungal infection": "Dermatologist",
    "gerd": "Gastroenterologist",
    "gastroenteritis": "Gastroenterologist",
    "heart attack": "Cardiologist",
    "hepatitis a": "Hepatologist",
    "hepatitis b": "Hepatologist",
    "hepatitis c": "Hepatologist",
    "hepatitis d": "Hepatologist",
    "hepatitis e": "Hepatologist",
    "hypertension": "Cardiologist",
    "hyperthyroidism": "Endocrinologist",
    "hypoglycemia": "Endocrinologist",
    "hypothyroidism": "Endocrinologist",
    "impetigo": "Dermatologist",
    "jaundice": "Hepatologist",
    "malaria": "Infectious Disease Specialist",
    "migraine": "Neurologist",
    "osteoarthritis": "Orthopedist",
    "paralysis (brain hemorrhage)": "Neurologist",
    "peptic ulcer disease": "Gastroenterologist",
    "pneumonia": "Pulmonologist",
    "psoriasis": "Dermatologist",
    "tuberculosis": "Pulmonologist",
    "typhoid": "Internal Medicine",
    "urinary tract infection": "Urologist",
    "varicose veins": "Vascular Surgeon",
}

DEFAULT_SPECIALIZATION = "General Physician"


class SymptomClassifier:
    def __init__(self, model_name: str = MODEL_NAME) -> None:
        self.model_name = model_name
        self.pipe = None

    def load(self) -> None:
        """Download (first run only) and load the PyTorch model into memory."""
        self.pipe = pipeline("text-classification", model=self.model_name)

    def _normalize_label(self, raw_label: str) -> str:
        """Convert LABEL_X or raw string output into a clean lowercase disease name."""
        if raw_label in LABEL_ID_TO_DISEASE:
            return LABEL_ID_TO_DISEASE[raw_label]
        return raw_label.lower().strip()

    def predict(self, symptom_text: str, top_k: int = 3) -> dict:
        """
        Classify free-text symptoms and map the top disease to a specialization.
        """
        if self.pipe is None:
            raise RuntimeError("Model is not loaded. Call load() first.")

        cleaned = symptom_text.strip()
        if not cleaned:
            raise ValueError("Symptom description cannot be empty.")

        raw_results = self.pipe(cleaned, top_k=top_k, truncation=True)
        if isinstance(raw_results, dict):
            raw_results = [raw_results]

        predictions = []
        for item in raw_results:
            disease = self._normalize_label(item["label"])
            predictions.append(
                {
                    "disease": disease,
                    "confidence": round(float(item["score"]), 4),
                    "specialization": DISEASE_TO_SPECIALIZATION.get(
                        disease, DEFAULT_SPECIALIZATION
                    ),
                }
            )

        top_match = predictions[0]
        return {
            "predicted_disease": top_match["disease"],
            "confidence": top_match["confidence"],
            "recommended_specialization": top_match["specialization"],
            "top_predictions": predictions,
            "disclaimer": "For informational purposes only; not a medical diagnosis.",
        }


if __name__ == "__main__":
    clf = SymptomClassifier()
    print("Loading model...")
    clf.load()

    samples = [
        "I have unbearable stomach pain and a burning sensation after eating.",
        "My nose has been clogged for days and I keep sneezing with a mild headache.",
        "My knee joints are swollen, stiff, and hurt especially in the morning.",
    ]
    for text in samples:
        print(f"\nInput: {text}")
        print(clf.predict(text))