import csv
from datetime import date, timedelta
from pathlib import Path
from random import Random
from statistics import mean

DATA = Path(__file__).resolve().parent / "data/canteen_logs.csv"
FIELDS = ("date day_of_week meal_slot dish_name is_exam_week is_holiday "
          "prepared_portions served_portions leftover_waste_kg bin_fill_pct").split()
# Slot, typical portions and nominal kg per portion
MENU = {"Masala Dosa": ("Breakfast", 148, .19), "Idli": ("Breakfast", 95, .14),
        "Meals Thali": ("Lunch", 190, .42), "Fried Rice": ("Lunch", 134, .28),
        "Veg Puff": ("Snacks", 112, .09), "Samosa": ("Snacks", 164, .10)}


def factor(day, exam, holiday):
    return (1.06, 1, 1.03, .99, .93, .72, .48)[day.weekday()] * (
        .78 if exam else 1) * (.3 if holiday else 1)


def generate(end):
    rng = Random(58)
    with DATA.open("w", newline="") as file:
        writer = csv.writer(file)
        writer.writerow(FIELDS)
        for i in range(60):
            day = end - timedelta(days=59-i)
            exam, holiday = int(27 <= i <= 33), int(i in (10, 41))
            fill = 0
            surplus = rng.uniform(.055, .16)
            for dish, (slot, base, mass) in MENU.items():
                demand = base * factor(day, exam, holiday)
                made = round(demand * (1 + surplus))
                sold = min(made, round(demand * rng.uniform(.9, 1.09)))
                kg = round((made-sold) * mass * rng.uniform(.85, 1.05), 2)
                fill = min(100, fill + kg * 3)
                writer.writerow([day, day.strftime("%A"), slot, dish, exam, holiday,
                                 made, sold, kg, round(fill)])


def read():
    with DATA.open(newline="") as file:
        rows = list(csv.DictReader(file))
    for row in rows:
        for key in FIELDS[4:]:
            row[key] = float(row[key]) if key == FIELDS[8] else int(row[key])
    return rows


def append(record):
    day = date.fromisoformat(str(record.get("date", date.today())))
    dish = record["dish_name"]
    if dish not in MENU or record["meal_slot"] != MENU[dish][0]:
        raise ValueError("Choose a menu dish for this slot")
    if day != date.today():
        raise ValueError("New batches must be dated today")
    for key in FIELDS[4:]:
        value = record.get(key, 0 if key.startswith("is_") else None)
        limit = 1 if key.startswith("is_") else 100 if key == FIELDS[9] else 10000
        if type(value) not in ((int, float) if key == FIELDS[8] else (int,)) or not 0 <= value <= limit:
            raise ValueError("Invalid " + key)
        record[key] = value
    if not 0 < record[FIELDS[6]] or record[FIELDS[7]] > record[FIELDS[6]]:
        raise ValueError("Check prepared and served counts")
    record.update(date=str(day), day_of_week=day.strftime("%A"))
    with DATA.open("a", newline="") as file:
        csv.DictWriter(file, FIELDS, extrasaction="ignore").writerow(record)


def summary(days=14, exam=False, holiday=False):
    rows = read()
    end = date.fromisoformat(max(r["date"] for r in rows))
    tomorrow = date.today() + timedelta(days=1)
    daily = {str(end-timedelta(days=i)): 0 for i in reversed(range(days))}
    dishes = dict.fromkeys(MENU, 0)
    history = {}
    made = sold = saved = avoided = 0
    for r in rows:
        d, dish = r["date"], r["dish_name"]
        p, s, kg = (r[k] for k in FIELDS[6:9])
        key = (dish, r["meal_slot"], d)
        batch = history.setdefault(key, [0, 0, 0, 0])
        batch[0] += p
        batch[1] += s / factor(date.fromisoformat(d), r["is_exam_week"], r["is_holiday"])
        batch[2] += kg
        batch[3] += p-s
        if d in daily:
            daily[d] += kg
            dishes[dish] += kg
            made += p
            sold += s
            difference = round(s * .15) - (p-s)
            saved += difference
            avoided += difference * MENU[dish][2]
    plan = []
    for dish, (slot, _, mass) in MENU.items():
        samples = [history[k] for k in sorted(history) if k[:2] == (dish, slot)][-28:]
        demand = round(mean(x[1] for x in samples) * factor(tomorrow, exam, holiday))
        prep = round(demand * 1.05)
        leftovers = sum(x[3] for x in samples)
        weight = sum(x[2] for x in samples)/leftovers if leftovers else mass
        plan.append(dict(dish=dish, slot=slot, predicted=demand, recommended=prep,
                         prepared=samples[-1][0], expected_kg=round((prep-demand)*weight, 2)))
    total = sum(daily.values())
    return dict(daily=daily, dishes=dishes, total=round(total, 2),
                waste_ratio=total/max(1, made), waste_pct=100*(made-sold)/max(1, made),
                saved=saved, avoided_co2e=round(avoided*2.5, 2), waste_co2e=round(total*2.5, 2),
                bin=rows[-1]["bin_fill_pct"], tomorrow=str(tomorrow), plan=plan,
                logs=[r for r in reversed(rows) if r["date"] in daily])


if __name__ == "__main__":
    generate(date.today())

