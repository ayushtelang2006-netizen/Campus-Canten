# CanteenWise

**[Open the live interactive demo](https://canteenwise-evs.chummysequoia256.chatgpt.site)**

Try **Forecast → Lunch → Holiday** to see how attendance changes the kitchen plan. You can also open `index.html` directly. The hosted and standalone versions run the calculations in your browser using a rolling synthetic calendar. Sample entries stay in the current tab for the day. The Python version below provides the persistent CSV and HTTP API. Rebuild the standalone file with `python build_demo.py` using the synthetic seed and `web/demo.js`.

**Smart food waste tracking and meal demand forecasting for a college canteen**  
BCS508 · Environmental Studies and E-Waste Management · Semester V

A kitchen that prepares the same number of lunches every day risks throwing away unsold meals when attendance falls. CanteenWise turns batch records into a preparation plan for tomorrow. Staff can compare weekday and holiday plans before deciding how much to cook.

## Run locally

Extract the ZIP or clone the repository. From the folder containing `app.py`, run this command with Python 3.10 or newer (tested with 3.12.6).

```sh
python app.py
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). On Windows you can also use `py app.py`. Stop with Ctrl+C. No pip installation, network, database, accounts or hardware required. The server is for local demonstrations only.

## Two-minute demonstration

1. On **Overview**, change the reporting period, move across the daily curve for exact weights and switch the dish breakdown between kg and %. The reporting window ends on the latest log date. Missing days count as zero.
2. Open **Forecast**, select Lunch and toggle Holiday. The green bars show predicted demand for tomorrow. Grey bars show the latest recorded prep count per dish. The forecast uses the full history regardless of the reporting filter.
3. Choose **Log waste** and add a new Lunch batch of Meals Thali with 110 prepared, 100 served, 4.2 kg discarded and 91% fill. **Waste logs** shows the row first. Overview should show **Collect now**. Each submission adds a batch for the computer's current date. Avoid entering the same batch twice.
4. Use **How it works** for the EVS explanation. Download the complete CSV from Waste logs.

Run `python -m unittest -v` for three checks covering the generator and aggregate arithmetic, calendar scenarios and a temporary HTTP server with valid/invalid writes. Tests leave the real CSV untouched. To start a fresh rolling demo, back up your CSV first. Running `python engine.py` **replaces** it with 60 days ending today.

## Input → Processing → Output

| Stage | What happens |
| --- | --- |
| Input | Kitchen prep sheets supply dish, meal slot and prepared count. Till sales estimate served portions. A simulated weighing scale and bin level sensor provide discarded kg and fill %. Exam schedules and the campus holiday calendar provide flags. |
| Processing | Python validates the batch, appends to CSV, groups by date and dish, computes impact estimates and fits a moving-average demand baseline. |
| Output | The kitchen gets a ranked breakdown of wasted food, a collection alert at 80% fill, recommended portions and expected waste for each dish and service. |

The included CSV has 360 simulated records over 60 consecutive days. Each day includes Masala Dosa and Idli at breakfast, Meals Thali and Fried Rice at lunch, Veg Puff and Samosa for snacks. A seeded generator varies demand, overproduction and discarded weights, with weekend dips, a seven-day exam interval and two holidays. Bin fill resets each morning in the simulation.

### How the forecast works

For each dish and slot, divide each batch's served count by its calendar multiplier. Sum these adjusted counts per day and average the latest 28 recorded days. Multiply by tomorrow's multiplier and round to whole portions. The Monday–Sunday factors are 1.06, 1, 1.03, 0.99, 0.93, 0.72 and 0.48. Exams multiply by 0.78 and holidays by 0.30. Both flags default to off and can be combined.

The kitchen prepares 5% above predicted sales, rounded. Expected kg equals that extra count times historical kg per unserved portion for the same dish over the fitting window, falling back to nominal portion weight if needed. For example, predicted sales of 100 and 0.2 kg per leftover portion give 105 to prepare and 1 kg expected waste.

These calendar assumptions are shared with the generator. Only the rolling baseline and waste weights are learned. Real deployment would need independent attendance and waste data, testing on future dates and checks for sold-out batches where sales understate demand.

### Metrics and environmental assumptions

- Total waste sums discarded kg. The API's `waste_ratio` is total kg divided by total prepared portions. **Avg waste %** is 100 × total unserved portions / total prepared portions, weighted by batch size.
- Estimated portions saved compare each batch to a hypothetical kitchen preparing 15% above observed sales. Subtract actual unserved portions from that rounded surplus. Negative values indicate excess preparation relative to the scenario.
- Multiply those differences by nominal dish weights in `engine.py`, then by an illustrative **2.5 kg CO₂e per kg of food** for avoided emissions. The API also multiplies tracked waste by 2.5 for a gross footprint proxy. This classroom assumption is not a measured landfill methane factor or evidence of savings caused by the app.

### Four expected environmental benefits

1. More accurate batch sizes can reduce edible food discarded after service.
2. Preparing fewer unnecessary portions can conserve cooking and washing water.
3. Smaller batches can reduce energy used to cook and keep food warm.
4. Less organic material sent to landfill can reduce methane formation.

## Files and API

- `app.py` serves the dashboard and JSON endpoints. `engine.py` owns simulation, validation, CSV storage, metrics and forecasting.
- `data/canteen_logs.csv` is the writable dataset. `web/` holds HTML, CSS and vanilla JavaScript with inline SVG charts.
- `test_app.py` contains the tests. `requirements.txt` has no third-party packages to pin.

`GET /api/dashboard?days=14&exam=0&holiday=0` returns daily and dish kg, metrics, filtered logs and the forecast. Days accepts 7, 14, 30 or 60. The flags affect tomorrow only. `GET /logs.csv` downloads all rows.

`POST /api/log` accepts an application/json batch like this one. Date and weekday are automatic. Flags are optional integers (0 or 1). Counts and fill percentage are integers. Waste is in kg.

```json
{
  "meal_slot": "Lunch",
  "dish_name": "Meals Thali",
  "prepared_portions": 110,
  "served_portions": 100,
  "leftover_waste_kg": 4.2,
  "bin_fill_pct": 91,
  "is_exam_week": 0,
  "is_holiday": 0
}
```

Success returns HTTP 201. Invalid input returns 400. The dashboard refreshes after saving and polls every 15 seconds for external readings. A sensor integration must join scale readings to the prep and sales counts before posting.

