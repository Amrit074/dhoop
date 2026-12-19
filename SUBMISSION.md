# Dhoop — Find a sunny seat for the whole break

A December break is short. A sunny bench can slip into shade before class starts, and the next sunny spot may be up stairs or behind a hostel gate. Dhoop helps students and campus visitors choose where and when to sit.

The offline planner projects shadows from a courtyard map and checks direct sunlight minute by minute. AWS’s open-source Cedar engine runs locally in WebAssembly. It checks each seat against residency, step-free requirements and opening hours for the entire break. Users can inspect every decision, edit the layout and export a comparison or calendar event.

On a fictional Delhi campus, a visitor needing step-free access gets 18 sunny minutes at Chai Corner at 10:30. Starting at 11:00 gives all 45, even when every building is modelled two metres taller. The result assumes clear skies and excludes trees, terrain and weather.

OpenAI Codex generated the design, code, tests, text and demo under entrant direction. The walkthrough uses Piper synthetic narration. Sources and licenses are listed in the README.
