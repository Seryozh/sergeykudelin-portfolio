"""The deep run actions of api/find.py, with the database call replaced by a recorder. No request leaves the machine.

Run: uv run --no-project -q --with pytest --with anthropic==2.17.0 pytest tests/test_deep.py -q"""
import importlib.util, os

import pytest

spec = importlib.util.spec_from_file_location("find", os.path.join(os.path.dirname(__file__), "..", "api", "find.py"))
find = importlib.util.module_from_spec(spec)
spec.loader.exec_module(find)

RUN = "11111111-1111-4111-8111-111111111111"


@pytest.fixture
def db(monkeypatch):
    calls, answers = [], {}

    def rpc_status(fn, args, timeout=8):
        calls.append((fn, args))
        return answers.get("_status", 200), answers.get(fn)

    monkeypatch.setattr(find, "rpc_status", rpc_status)
    monkeypatch.setattr(find, "rpc", lambda fn, args, timeout=8: rpc_status(fn, args, timeout)[1])
    monkeypatch.setattr(find, "logo", lambda d: f"logo:{d}" if d else "")
    return calls, answers


def result():
    return {"approach": "Looked for companies whose pages name the need.",
            "companies": [
                {"company": "Acme", "domain": "acme.com", "headline": "Head A", "plain": "Plain A", "for_the_ceo": "Ceo A", "who": "Ann, CTO",
                 "first_line": "First A", "confidence": "medium",
                 "evidence": [{"claim": "Claim 1", "quote": "quote one", "source": "s1"}, {"claim": "Claim 2", "quote": "quote two", "source": "s2"}]},
                {"company": "Bolt", "domain": "https://www.bolt.io/about", "headline": "Head B", "plain": "Plain B", "for_the_ceo": "Ceo B", "who": "",
                 "first_line": "First B", "confidence": "low", "evidence": [{"claim": "Claim 3", "quote": "quote three", "source": "s9"}]}],
            "considered_not_picked": [{"company": "Corp", "reason": "already a customer"}],
            "sources": {"s1": {"url": "https://acme.com/jobs", "title": "Jobs"}, "s2": {"url": "javascript:alert(1)", "title": "Bad"}}}


def test_peek_and_start_refuse_a_malformed_code_without_calling_the_database(db):
    calls, _ = db
    for code in ("", None, "ab", "has space1", "<script>", "a" * 41, 12345, ["abcdef"]):
        assert find.deep_peek({"code": code}, "ip", "geo")[0] == 404
        assert find.deep_start({"code": code}, "ip", "geo")[0] == 404
    assert calls == []


def test_peek_returns_the_domain_and_the_run_to_show(db):
    calls, answers = db
    answers["site_deep_peek"] = {"ok": True, "domain": "example.com", "run_id": None}
    assert find.deep_peek({"code": " AbC123xyz0 "}, "ip", "geo") == (200, {"domain": "example.com", "run_id": None})
    assert calls == [("site_deep_peek", {"p_code": "abc123xyz0"})]
    answers["site_deep_peek"] = {"ok": False}
    assert find.deep_peek({"code": "abc123xyz0"}, "ip", "geo")[0] == 404


def test_start_passes_the_code_and_returns_the_run(db):
    calls, answers = db
    answers["site_deep_start"] = {"ok": True, "run_id": RUN, "domain": "example.com"}
    assert find.deep_start({"code": "abc123xyz0"}, "ip", "geo") == (200, {"run_id": RUN, "domain": "example.com"})
    assert calls == [("site_deep_start", {"p_code": "abc123xyz0"})]


def test_start_maps_limit_to_429_and_unknown_to_404(db):
    _, answers = db
    answers["site_deep_start"] = {"ok": False, "reason": "limit"}
    assert find.deep_start({"code": "abc123xyz0"}, "ip", "geo") == (429, {"error": "limit"})
    answers["site_deep_start"] = {"ok": False, "reason": "code"}
    assert find.deep_start({"code": "abc123xyz0"}, "ip", "geo") == (404, {"error": "no_code"})
    answers["site_deep_start"] = None  # the database did not answer
    assert find.deep_start({"code": "abc123xyz0"}, "ip", "geo")[0] == 404


def test_progress_refuses_a_bad_run_id_and_an_unknown_run(db):
    calls, answers = db
    assert find.deep_progress({"run_id": "nope"}, "ip", "geo")[0] == 400
    assert calls == []
    assert find.deep_progress({"run_id": RUN}, "ip", "geo")[0] == 404


def test_progress_tells_a_failed_database_call_from_an_unknown_run(db):
    calls, answers = db
    for status in (0, 500, 401):
        answers["_status"] = status
        assert find.deep_progress({"run_id": RUN}, "ip", "geo") == (503, {"error": "unavailable"}), status
    answers["_status"] = 200
    assert find.deep_progress({"run_id": RUN}, "ip", "geo")[0] == 404


def test_progress_hides_the_result_until_released(db):
    _, answers = db
    answers["site_deep_progress"] = {"domain": "example.com", "state": "checking", "steps": ["Searching: x", 5, None], "date": "Dec 7, 2026",
                                     "slow_check": True, "result": result()}  # even if a result were sent by mistake
    status, out = find.deep_progress({"run_id": RUN}, "ip", "geo")
    assert status == 200 and out == {"domain": "example.com", "state": "checking", "steps": ["Searching: x", "5"], "slow_check": True, "date": "Dec 7, 2026"}


def test_progress_turns_a_released_result_into_leads(db):
    _, answers = db
    answers["site_deep_progress"] = {"domain": "example.com", "state": "released", "steps": [], "date": "Dec 7, 2026", "slow_check": False, "result": result()}
    status, out = find.deep_progress({"run_id": RUN}, "ip", "geo")
    assert status == 200 and out["title"] == "Companies that need what example.com sells"
    a, b = out["leads"]
    assert (a["n"], a["d"], a["w"], a["head"], a["plain"], a["why"], a["who"], a["first"], a["conf"], a["logo"]) == \
        ("Acme", "acme.com", "acme.com", "Head A", "Plain A", "Ceo A", "Ann, CTO", "First A", "medium", "logo:acme.com")
    assert a["ev"] == [{"claim": "Claim 1", "q": "quote one", "u": "https://acme.com/jobs", "t": "Jobs"},
                       {"claim": "Claim 2", "q": "quote two", "u": "", "t": "Bad"}]  # a javascript: address is never a link
    assert b["d"] == "bolt.io" and b["ev"] == [{"claim": "Claim 3", "q": "quote three", "u": "", "t": ""}]
    assert out["skipped"] == ["Corp: already a customer"]
    assert out["approach"] == "Looked for companies whose pages name the need."
    assert "result" not in out and "sources" not in out


def test_request_checks_the_domain_and_the_email_before_the_database(db):
    calls, answers = db
    for body in ({}, {"domain": "acme.com"}, {"domain": "acme.com", "email": "not an email"}, {"domain": "acme.com", "email": "a@b"},
                 {"domain": "<script>", "email": "ann@acme.com"}, {"domain": "a" * 70 + ".com", "email": "ann@acme.com"}, {"domain": 5, "email": ["x"]}):
        assert find.deep_request(body, "ip", "geo")[0] == 400, body
    assert calls == []


def test_request_passes_the_cleaned_domain_the_email_and_the_address_hash(db):
    calls, answers = db
    answers["site_deep_request"] = {"ok": True, "run_id": RUN, "domain": "acme.com"}
    assert find.deep_request({"domain": "https://www.Acme.com/pricing", "email": " Ann@Acme.com "}, "iphash", "geo") == (200, {"run_id": RUN, "domain": "acme.com"})
    assert calls == [("site_deep_request", {"p_domain": "acme.com", "p_email": "ann@acme.com", "p_ip": "iphash"})]


def test_request_maps_the_refusals(db):
    calls, answers = db
    for reason, want in (("limit", (429, {"error": "limit"})), ("full", (429, {"error": "full"})), ("domain", (400, {"error": "domain"})), ("email", (400, {"error": "email"}))):
        answers["site_deep_request"] = {"ok": False, "reason": reason}
        assert find.deep_request({"domain": "acme.com", "email": "ann@acme.com"}, "ip", "geo") == want
    answers["_status"] = 0
    assert find.deep_request({"domain": "acme.com", "email": "ann@acme.com"}, "ip", "geo") == (503, {"error": "unavailable"})
    answers["_status"], answers["site_deep_request"] = 200, {"ok": True, "run_id": "not-a-run"}
    assert find.deep_request({"domain": "acme.com", "email": "ann@acme.com"}, "ip", "geo") == (503, {"error": "unavailable"})


def test_answers_reach_telegram_named_as_answers(db, monkeypatch):
    calls, answers = db
    answers["site_add_lead"] = True
    sent = []
    monkeypatch.setattr(find, "telegram", sent.append)
    status, data = find.lead({"email": "ann@acme.com", "domain": "acme.com", "note": "Who buys it? Founders", "kind": "answers"}, "ip", "Miami")
    assert (status, data) == (200, {"ok": True})
    assert "ответы на вопросы" in sent[0] and "Who buys it? Founders" in sent[0] and "acme.com" in sent[0]
    assert "лимит" not in sent[0]


def test_deep_leads_survives_odd_shapes():
    for bad in (None, {}, [], "x", {"companies": "five"}, {"companies": [1, None, "a"]}, {"companies": [{"evidence": [1, "x", None]}], "sources": []},
                {"companies": [{"company": {"a": 1}, "evidence": [{"source": ["s1"], "quote": 5}]}], "considered_not_picked": [3, {"company": None}]}):
        leads, skipped = find.deep_leads(bad)
        assert isinstance(leads, list) and isinstance(skipped, list)
        for l in leads:
            assert all(isinstance(l[k], str) for k in ("n", "d", "w", "head", "plain", "why", "who", "first", "conf"))
            assert all(isinstance(e[k], str) for e in l["ev"] for k in ("claim", "q", "u", "t"))
    many = {"companies": [{"company": f"C{i}", "evidence": []} for i in range(9)]}
    assert len(find.deep_leads(many)[0]) == 5


def test_the_actions_are_registered():
    assert find.ACTIONS["deep_peek"] is find.deep_peek and find.ACTIONS["deep_start"] is find.deep_start and find.ACTIONS["deep_progress"] is find.deep_progress and find.ACTIONS["deep_request"] is find.deep_request
    assert find.ACTIONS["deep_answer"] is find.deep_answer


def test_the_old_searches_that_cost_money_can_no_longer_be_called():
    for name in ("start", "search", "agent", "free"):
        assert name not in find.ACTIONS, name


def test_progress_passes_the_questions_on_as_plain_text_while_the_run_is_going(db):
    calls, answers = db
    answers["site_deep_progress"] = {"domain": "acme.com", "state": "running", "steps": [], "date": "Dec 7, 2026", "questions": [
        {"q": "Who buys it?" + "x" * 400, "options": ["Founders", 7, {"a": 1}, "o" * 200, "five", "six"]}, "junk", {"q": ""}, {"q": "Which regions?"}, {"q": "A third one?"}]}
    status, out = find.deep_progress({"run_id": RUN}, "ip", "geo")
    qs = out["questions"]
    assert status == 200 and len(qs) == 2
    assert len(qs[0]["q"]) == 160 and qs[0]["options"] == ["Founders", "7", "o" * 60, "five"]
    assert qs[1] == {"q": "Which regions?", "options": []}
    answers["site_deep_progress"]["state"] = "checking"
    assert "questions" not in find.deep_progress({"run_id": RUN}, "ip", "geo")[1]
    answers["site_deep_progress"].update(state="running", questions=None)
    assert "questions" not in find.deep_progress({"run_id": RUN}, "ip", "geo")[1]


def test_an_answer_of_the_wrong_shape_never_reaches_the_database(db):
    calls, answers = db
    for bad in ({"run_id": "nope", "answers": []}, {"run_id": RUN}, {"run_id": RUN, "answers": "Founders"}, {"run_id": RUN, "answers": [{"i": 0, "a": "x"}] * 3},
                {"run_id": RUN, "answers": [{"i": 2, "a": "x"}]}, {"run_id": RUN, "answers": [{"i": "0", "a": "x"}]}, {"run_id": RUN, "answers": [{"i": True, "a": "x"}]},
                {"run_id": RUN, "answers": [{"i": 0, "a": 5}]}, {"run_id": RUN, "answers": ["x"]}):
        assert find.deep_answer(bad, "ip", "geo")[0] == 400, bad
    assert calls == []


def test_answers_go_to_the_database_cut_short_and_blanks_left_out(db):
    calls, answers = db
    answers["site_deep_answer"] = True
    body = {"run_id": RUN, "answers": [{"i": 1, "a": "  US  and\nUK " + "x" * 400, "q": "ignored"}, {"i": 0, "a": "   "}]}
    assert find.deep_answer(body, "ip", "geo") == (200, {"ok": True})
    fn, args = calls[0]
    assert fn == "site_deep_answer" and args["p_run"] == RUN
    assert len(args["p_answers"]) == 1 and args["p_answers"][0]["i"] == 1 and set(args["p_answers"][0]) == {"i", "a"}
    assert args["p_answers"][0]["a"].startswith("US and UK x") and len(args["p_answers"][0]["a"]) == 200
    assert find.deep_answer({"run_id": RUN, "answers": []}, "ip", "geo") == (200, {"ok": True})   # skipping is an answer too
    assert calls[1][1]["p_answers"] == []


def test_an_answer_that_came_too_late_and_a_failed_database_are_told_apart(db):
    calls, answers = db
    answers["site_deep_answer"] = False
    assert find.deep_answer({"run_id": RUN, "answers": [{"i": 0, "a": "x"}]}, "ip", "geo") == (409, {"error": "closed"})
    answers["_status"] = 500
    assert find.deep_answer({"run_id": RUN, "answers": [{"i": 0, "a": "x"}]}, "ip", "geo") == (503, {"error": "unavailable"})


def test_progress_adds_the_company_logo_only_when_the_page_asks_for_it(db):
    _, answers = db
    answers["site_deep_progress"] = {"domain": "example.com", "state": "running", "steps": [], "date": "Dec 7, 2026", "slow_check": False}
    assert "logo" not in find.deep_progress({"run_id": RUN}, "ip", "geo")[1]
    assert "logo" not in find.deep_progress({"run_id": RUN, "logo": "yes"}, "ip", "geo")[1]
    assert find.deep_progress({"run_id": RUN, "logo": True}, "ip", "geo")[1]["logo"] == "logo:example.com"
