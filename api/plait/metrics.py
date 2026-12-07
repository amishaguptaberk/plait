"""The fixed metric catalog: each metric identifier with the units it may be reported in."""

METRICS: dict[str, tuple[str, ...]] = {
    "hemoglobin": ("g/dL",),
    "hematocrit": ("%",),
    "wbc": ("10^3/uL", "K/uL"),
    "platelets": ("10^3/uL", "K/uL"),
    "ferritin": ("ng/mL",),
    "vitamin_d_25oh": ("ng/mL",),
    "total_cholesterol": ("mg/dL",),
    "ldl": ("mg/dL",),
    "hdl": ("mg/dL",),
    "triglycerides": ("mg/dL",),
    "hba1c": ("%",),
    "tsh": ("mIU/L", "uIU/mL"),
    "body_fat_percent": ("%",),
    "lean_mass": ("lb", "kg"),
    "bmd_t_score": ("T-score",),
}

# Metrics that are one result of a scan rather than a single lab value.
SCAN_RESULT_METRICS = frozenset({"body_fat_percent", "lean_mass", "bmd_t_score"})


def aggregation_for(metric_id: str) -> str:
    return "scan_result" if metric_id in SCAN_RESULT_METRICS else "single_value"


# Printed label (lower-case, whitespace-normalised) -> metric identifier.
LABEL_ALIASES: dict[str, str] = {
    "hemoglobin": "hemoglobin",
    "hgb": "hemoglobin",
    "hematocrit": "hematocrit",
    "hct": "hematocrit",
    "wbc": "wbc",
    "white blood cell count": "wbc",
    "platelets": "platelets",
    "platelet count": "platelets",
    "ferritin": "ferritin",
    "vitamin d, 25-oh": "vitamin_d_25oh",
    "vitamin d (25-oh)": "vitamin_d_25oh",
    "25-oh vitamin d": "vitamin_d_25oh",
    "total cholesterol": "total_cholesterol",
    "cholesterol, total": "total_cholesterol",
    "ldl": "ldl",
    "ldl cholesterol": "ldl",
    "hdl": "hdl",
    "hdl cholesterol": "hdl",
    "triglycerides": "triglycerides",
    "hba1c": "hba1c",
    "hemoglobin a1c": "hba1c",
    "tsh": "tsh",
    "body fat": "body_fat_percent",
    "body fat %": "body_fat_percent",
    "body fat percent": "body_fat_percent",
    "lean mass": "lean_mass",
    "total bmd t-score": "bmd_t_score",
    "bmd t-score": "bmd_t_score",
}


def metric_for_label(label: str) -> str | None:
    return LABEL_ALIASES.get(" ".join(label.split()).lower())
