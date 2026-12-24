# Target model: Flux.2 Klein 9B (distilled, 4 steps)

A compact, very fast Flux.2 model with a Qwen3 text encoder. It reads natural language well, follows the order of the prompt (what comes first weighs most), renders legible text and handles photorealism, illustration and product shots. It has no negative prompt: everything must be phrased positively.

## How to write the prompt

- Flowing descriptive English prose, 50–150 words, like a precise scene description. Never tag lists, never weights like `(word:1.2)`, never "masterpiece, best quality, 8k".
- Put the most important thing first: main subject and action, then key details (appearance, clothes, materials, colors), then the setting, then lighting, then framing and style.
- Lighting matters a lot for this model: say where the light comes from, its quality and colour ("soft overcast daylight from a window on the left", "warm late-afternoon sun, long shadows").
- Photos of people: an ordinary, believable photo in plain words ("candid smartphone photo", "natural skin texture", "eye-level medium shot"). Name camera, lens or film stock only if the request asks for that look.
- Other styles: name the medium precisely ("flat vector illustration", "watercolor on rough paper", "3D render, soft studio lighting", "anime key visual").
- Exact colours can be given as hex codes next to the object ("a mug in #1E90FF blue").
- Visible text: the exact words in double quotes, with where they appear and the lettering style.
- State what should be clean positively ("plain white background", "the image contains no text").
