from examples.evaluate_anomaly import datasets, evaluate


def test_evaluation_has_disjoint_records_and_reports_false_positives_and_misses():
    train, test = datasets()
    assert all(event not in train for event, _ in test)
    report = evaluate()
    assert report["training_count"] == 80 and report["test_count"] == 38
    combined = report["results"]["combined"]
    assert combined["false_positive"] == 4
    assert combined["false_negative"] == 4
    assert combined["true_positive"] > report["results"]["rules"]["true_positive"]
