"""Run with python -m unittest -v. Only temporary CSV files are modified."""
import json
import tempfile
import threading
import unittest
from datetime import date
from http.client import HTTPConnection
from pathlib import Path
from unittest.mock import patch

import app
import engine


class Demo(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        swap = patch.object(engine, "DATA", Path(temp.name) / "test.csv")
        swap.start()
        self.addCleanup(swap.stop)
        engine.generate(date.today())

    def test_data_and_metrics(self):
        rows = engine.read()
        self.assertEqual(len(rows), 360)
        self.assertEqual(len({r["date"] for r in rows}), 60)
        result = engine.summary(60)
        self.assertAlmostEqual(sum(result["dishes"].values()), result["total"])
        self.assertAlmostEqual(sum(result["daily"].values()), result["total"])
        self.assertAlmostEqual(result["waste_ratio"],
                               result["total"]/sum(r["prepared_portions"] for r in rows))
        for row in rows:
            self.assertLessEqual(row["served_portions"], row["prepared_portions"])

    def test_calendar(self):
        normal = engine.summary()["plan"]
        for scenario in (dict(exam=True), dict(holiday=True)):
            other = engine.summary(**scenario)["plan"]
            for a, b in zip(normal, other):
                self.assertGreater(a["predicted"], b["predicted"])
                self.assertGreaterEqual(b["recommended"], b["predicted"])
                self.assertGreaterEqual(b["expected_kg"], 0)

    def test_http(self):
        with app.HTTPServer(("127.0.0.1", 0), app.Handler) as server:
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                def request(path, body=None, status=200):
                    client = HTTPConnection(*server.server_address, timeout=3)
                    try:
                        client.request("POST" if body else "GET", path,
                                       json.dumps(body) if body else None,
                                       {"Content-Type": "application/json"})
                        response = client.getresponse()
                        self.assertEqual(response.status, status)
                        return response.read()
                    finally:
                        client.close()

                for path in ("/", "/app.js", "/style.css", "/logs.csv"):
                    self.assertTrue(request(path))
                before = json.loads(request("/api/dashboard"))
                batch = dict(meal_slot="Lunch", dish_name="Meals Thali",
                             prepared_portions=110, served_portions=100,
                             leftover_waste_kg=4.2, bin_fill_pct=91)
                request("/api/log", dict(batch, bin_fill_pct=101), 400)
                request("/api/log", dict(batch, served_portions=111), 400)
                request("/api/log", batch, 201)
                after = json.loads(request("/api/dashboard"))
                self.assertEqual(len(engine.read()), 361)
                self.assertAlmostEqual(after["total"], before["total"]+4.2)
                self.assertEqual(after["bin"], 91)
                self.assertGreater(after["plan"][2]["predicted"], before["plan"][2]["predicted"])
            finally:
                server.shutdown()
                thread.join()

