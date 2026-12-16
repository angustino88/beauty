"""Live check data (beauty issue #96): one 16 x 50 m hall with 400 racks (20 rows x 20) and a full 48U rack.

Run in lab-mango on a throwaway database after `migrate` and `seed_reference_models`:
    uv run python manage.py shell < /path/to/beauty/docs/dcim/live-seed.py
The user has no password; sign in by minting a refresh token in the Django shell (see docs/dcim/HANDOFF.md).
"""
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group

from core.labs.features.equipment.application.place_equipment import PlaceEquipmentInput, place_equipment
from core.labs.models import Equipment, Room, RoomSlot, Station, StationType
from core.labs.models.resource.equipment.reference_data import EquipmentCategory, EquipmentKind
from core.labs.models.visual_models import VisualModelAsset
from core.users.models import URSGroup

User = get_user_model()
user, _ = User.objects.get_or_create(username="live.check", defaults={"email": "live-check@example.invalid"})
user.set_unusable_password()
user.is_staff = True
user.save()
group, _ = Group.objects.get_or_create(name="live-labs-coord")
URSGroup.objects.get_or_create(group=group, defaults={"urs_group_id": 990001, "labs_role": "coord"})
user.groups.add(group)

rack42 = VisualModelAsset.objects.get(name="Reference · Server rack 42U 600x1200")
rack48 = VisualModelAsset.objects.get(name="Reference · Server rack 48U 600x1200")
switch = VisualModelAsset.objects.get(name="Reference · Managed network switch 1U")
sim2u = VisualModelAsset.objects.get(name="Reference · Multi-channel BMS battery simulator 2U")
rtype, _ = StationType.objects.get_or_create(name="Live server rack", defaults={"kind": "rack", "default_rack_units": 42, "visual_model": rack42})

ROWS, COLS = 20, 20
room, created = Room.objects.get_or_create(
    sku="LIVE-HALL-1",
    defaults=dict(
        name="Live hall 1", layout_rows=ROWS, layout_columns=COLS, width_m=Decimal("16.000"), length_m=Decimal("50.000"),
        usable_height_m=Decimal("3.200"), floor_load_kn_m2=Decimal("12.00"), power_capacity_w=2_000_000, cooling_capacity_w=1_800_000,
        geometry={"schema_version": 1, "walls": [
            {"from": [0, 0], "to": [16000, 0], "thickness_mm": 250},
            {"from": [16000, 0], "to": [16000, 50000], "thickness_mm": 250},
            {"from": [16000, 50000], "to": [0, 50000], "thickness_mm": 250,
             "openings": [{"kind": "double_door", "offset_mm": 7000, "width_mm": 1800}]},
            {"from": [0, 50000], "to": [0, 0], "thickness_mm": 250},
        ], "columns": [{"x_mm": 7800, "y_mm": 24800, "width_mm": 400, "depth_mm": 400}]},
    ),
)
if created:
    for row in range(ROWS):
        for col in range(COLS):
            slot = RoomSlot.objects.create(
                room=room, row_index=row, col_index=col, slot_code=f"{chr(65 + row)}{col + 1:02d}",
                x_mm=2000 + col * 600 + 300, y_mm=1500 + row * 2400 + 600, width_mm=600, depth_mm=1200,
                orientation_degrees=0 if row % 2 == 0 else 180,
            )
            full = row == 0 and col == 0
            Station.objects.create(
                sku=f"LIVE-R-{row:02d}{col:02d}", name="Rack FULL 48U" if full else f"Rack {slot.slot_code}",
                room=room, slot=slot, type=rtype, rack_units=48 if full else 42,
                visual_model=rack48 if full else None, power_capacity_w=12000,
            )

category = EquipmentCategory.objects.order_by("pk").first()
kind, _ = EquipmentKind.objects.get_or_create(category=category, name="Live rack device")


def mount(station, units, height, model, n):
    for i, unit in enumerate(units):
        sku = f"LIVE-EQ-{station.pk}-{i}"
        if Equipment.objects.filter(sku=sku).exists():
            continue
        eq = Equipment.objects.create(sku=sku, name=f"{station.name} device {i + 1}", kind=kind, visual_model=model)
        place_equipment(
            PlaceEquipmentInput(equipment_id=eq.pk, station_id=station.pk, rack_unit=unit, rack_unit_height=height, rack_face="front"),
            actor=user,
        )


full = Station.objects.get(sku="LIVE-R-0000")
mount(full, [1 + 2 * i for i in range(23)], 2, sim2u, 23)  # units 1-46
mount(Station.objects.get(sku="LIVE-R-0001"), [40, 41, 42], 1, switch, 3)
for station in Station.objects.filter(room=room).exclude(sku__in=["LIVE-R-0000", "LIVE-R-0001"]).order_by("pk")[:40]:
    mount(station, [1, 5, 9], 2, sim2u, 3)
print("room", room.pk, "stations", Station.objects.filter(room=room).count(), "equipment", Equipment.objects.filter(sku__startswith="LIVE-EQ").count())
