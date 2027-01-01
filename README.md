# TransformingBench

Interactive research homepage at [transformingbench.github.io](https://transformingbench.github.io/). Choose [English](https://transformingbench.github.io/?lang=en), [中文](https://transformingbench.github.io/?lang=zh) or [日本語](https://transformingbench.github.io/?lang=ja).

The viewer features MP-10, MP-11, MP-17, MP-20, MP-29, MP-56, MP-57, MM-02A, NX-01 and NX-03. Select a thumbnail pair below the viewer to switch mechanisms while keeping the selected agent. The left image shows the robot and the right image shows its target form. The results table still covers all 50. The [full dataset](https://huggingface.co/datasets/shijz/TransformingBench) includes the archived trials and the replay builder. It is private during release preparation.

Select a mechanism and **GT** to play a known reference solution. Choose an agent for recorded moves. Orange marks indicate blocked commands. Use the arrow keys to step, space to toggle playback, and drag the model to orbit. The target appears alongside the recorded pose at the start and end. During playback the moving mechanism fills the viewport. JointErr reports the final normalized joint error for the selected trial. To share a run, copy its URL after choosing the model and attempt.

The viewer loads only the selected mechanism and its display tracks. It renders local rigid transforms between recorded poses. Intermediate animation is illustrative. It omits thinking time, and does not run the collision judge. Original part identifiers are retained where translations would be ambiguous. Reference paths are feasible examples and may have alternatives.

## Interactive tools

[Try MP-10](https://transformingbench.github.io/#tools) starts the full V2.4 Hard T1 task in the browser. Transform the robot into a truck with 85 joints and 105 joint moves. The 40-minute clock starts on first interaction. Select a joint on the model or in the list, set its destination or relative displacement, then press **Move**. Use **Stage joint** to combine up to four axes. A collision rolls back the entire command and charges each attempted axis. **Parts** exposes the 48 part controls. **Reset** starts a new run.

The **Tools** tab accepts JSON for all nine tools. Use `observe` or `list_parts` to explore the controls. Call `view` on the current or target pose with a preset or free camera. Only the current pose supports joint focus and X-ray. Supply `pick` with normalized coordinates on the latest view, measured from the top left. Get a new view after a successful move. The visual controls also support direct picking, orbit and zoom. Apply `move_to`, `move_by` or `move_part`, then finish with `submit` or `give_up`.

The browser bundle includes the MP-10 mechanism, collision engine, spatial adapter and eight-view reference-camera scoring routine. Submission ends the trial before scoring. The maximum visual error must be at most 0.1%. JointAcc and JointErr are reported separately. The local clock measures elapsed time on the visitor's device. Browser rendering can vary with the graphics driver. No attempt is uploaded or added to the benchmark results.

For local preview, serve the root over HTTP with `python3 -m http.server --bind 127.0.0.1 8000`. Open http://127.0.0.1:8000 in a recent browser with WebGL 2 and gzip DecompressionStream support.

The [benchmark repository](https://github.com/JingzheShi/TransformingBench) is currently private. The [citation section](https://transformingbench.github.io/#citation) includes a copyable [BibTeX entry](citation.bib). The paper link is pending. This website contains display assets for research visualization. The evaluation harness and private records are separate. Product names and marks belong to their respective owners.

The page layout takes inspiration from [PRISM-Physics](https://open-prism.github.io/PRISM-Physics/). All transformation examples are rendered from TransformingBench.

Three.js is distributed under its [MIT license](assets/three-LICENSE.txt). Inter and Space Grotesk are distributed under the SIL Open Font License ([Inter](assets/inter-LICENSE.txt), [Space Grotesk](assets/space-grotesk-LICENSE.txt)).
