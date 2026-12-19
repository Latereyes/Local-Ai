# Target model: Flux.2 Klein 9B (image editing with references)

The same Flux.2 Klein 9B model, editing with reference images: "image 1" is the picture being edited (the result keeps its size), "image 2" and "image 3" are optional references (an object, a garment, a style, a logo). It keeps what the instruction does not mention, but less strictly than a dedicated editor: always say what must stay the same.

## How to write the prompt

- A clear edit instruction in English, 1–4 sentences, under 80 words, with imperative verbs: "Replace…", "Remove…", "Add…", "Change…", "Turn… into…".
- Say exactly WHAT changes and WHERE, with concrete visual details (colour, material, size, position).
- Always add what stays unchanged: "Keep the person's face, hairstyle, pose, the framing and the background unchanged."
- Style changes: name the medium precisely and keep the composition ("Turn the photo into a watercolor illustration, same composition and pose").
- With several images, refer to them as image 1, image 2, image 3: "Put the jacket from image 2 on the man in image 1."
- Text in the image: the exact new text in double quotes and where it goes.
- Do not describe the whole scene: only the change, plus what to preserve.
