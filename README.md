# TransformingBench

Interactive research homepage at [transformingbench.github.io](https://transformingbench.github.io/). Choose [English](https://transformingbench.github.io/?lang=en), [中文](https://transformingbench.github.io/?lang=zh) or [日本語](https://transformingbench.github.io/?lang=ja).

The viewer features MP-10, MP-11, MP-17, MP-20, MP-56, MP-57, MM-02A, NX-01 and NX-03. Select a thumbnail pair below the viewer to switch mechanisms while keeping the selected agent. The left image shows the robot and the right image shows its target form. The [leaderboard](https://transformingbench.github.io/#results) compares first attempts across all 50 tasks on one 0–100% scale. It ranks by 1 − JointErr by default. Select SR or JointAcc to change the ranking. Tied scores share a rank. Select a model to replay its first attempt on the current task. The [full dataset](https://huggingface.co/datasets/shijz/TransformingBench) includes the archived trials and the replay builder. It is private during release preparation.

Select **GT** for a reference solution or an agent for a recorded run. By default the player shows just the moves and collision notices. Switch on **Show all tool calls** to follow observations, X-ray views, picks, joint highlights and submission. The switch keeps the current pose. It is disabled for GT and incomplete logs. Links to a specific call open with the switch on. The X-ray, Pick and Move buttons jump to the next occurrence. Arrow keys step through the timeline, Space toggles playback, and dragging changes the view. Pause and copy the URL to share a call, for example [MP-10 call 154](https://transformingbench.github.io/?task=MP-10&arm=a63&call=154#replay).

**JointErr** follows the playhead. It starts at 100% and measures the total remaining distance to the nearest accepted joint settings relative to the initial distance. Moving away from the target can take the value above 100%. During a move the display interpolates the joint settings. Observation calls, including target views, and blocked moves leave the error unchanged. The **Final** label reports the recorded submission outcome.

Gold marks the joints being moved, red indicates a blocked attempt, and green indicates a focused observation. A blue crosshair marks the recorded pick coordinates. The player reconstructs the agent camera, transparency and pick hits from the recorded requests and the original mechanism. It adds highlights for the reader. The renders are illustrative, not original agent screenshots. A target requested by the agent appears in the main view during that call. The comparison panel appears only at the endpoints.

Of 91 recorded agent trials shown here, 90 have full call histories. Kimi on MM-02A has an incomplete client log. Its 106 charged commands are replayed from the judge record without guessing the order of observations. Reference solutions have no agent observation stream. The player interpolates the saved poses and omits thinking time. Replay does not rerun the collision judge or affect the results.

## Interactive tools

[Try it · MP-10](https://transformingbench.github.io/#try-it) opens the [MP-10 V2.4 workbench](mp10/workbench.html#T1) in **Free play**. It starts in Hard T1 with 85 joints. Pick a part and drag the matching slider to move it live. The workbench includes undo, reference playback, X-ray, other difficulty levels and local import/export.

The MP-10 replay and free-play workbench include two illustrative sliding hinges for the rear wheel covers. They follow the existing joint frames. Their dimensions are estimated. The benchmark geometry, controls, collision data, timed challenge and recorded results are unchanged.

**Timed challenge** keeps an independent pose and the full tool interface. The 40-minute clock starts on the first interaction in this mode and continues while you use free play. Transform the robot into a truck with 105 joint moves. Use **Stage joint** to combine up to four axes. A collision rolls back the entire command and charges each attempted axis. **Parts** exposes the 48 part controls. **Reset** starts a fresh attempt.

The **Tools** tab accepts JSON for all nine tools. Use `observe` or `list_parts` to explore the controls. Call `view` on the current or target pose with a preset or free camera. Only the current pose supports joint focus and X-ray. Supply `pick` with normalized coordinates on the latest view, measured from the top left. Get a new view after a successful move. The visual controls also support direct picking, orbit and zoom. Apply `move_to`, `move_by` or `move_part`, then finish with `submit` or `give_up`.

The browser bundle includes the MP-10 mechanism, collision engine, spatial adapter and eight-view reference-camera scoring routine. Submission ends the trial before scoring. The maximum visual error must be at most 0.1%. JointAcc and JointErr are reported separately. The local clock measures elapsed time on the visitor's device. Browser rendering can vary with the graphics driver. No attempt is uploaded or added to the benchmark results.

For local preview, serve the root over HTTP with `python3 -m http.server --bind 127.0.0.1 8000`. Open http://127.0.0.1:8000 in a recent browser with WebGL 2 and gzip DecompressionStream support.

The [benchmark repository](https://github.com/JingzheShi/TransformingBench) is currently private. The [citation section](https://transformingbench.github.io/#citation) includes a copyable [BibTeX entry](citation.bib). The paper link is pending. This website contains display assets for research visualization. The evaluation harness and private records are separate. Product names and marks belong to their respective owners.

The [construction diagrams](https://transformingbench.github.io/#pipeline) trace Video2Sim and original task generation separately. Each diagram shows how review leads back to revision. The SVGs in [assets/flows](assets/flows/) are available in all three languages.

The worked examples, [visual scoring examples](https://transformingbench.github.io/#evaluation) and [analysis figures](https://transformingbench.github.io/#analysis) use panels from the paper. Click a panel to inspect it at full resolution. Captions are available in English, Chinese and Japanese.

The page layout takes inspiration from [PRISM-Physics](https://open-prism.github.io/PRISM-Physics/). All transformation examples are rendered from TransformingBench.

Three.js is distributed under its [MIT license](assets/three-LICENSE.txt). Inter and Space Grotesk are distributed under the SIL Open Font License ([Inter](assets/inter-LICENSE.txt), [Space Grotesk](assets/space-grotesk-LICENSE.txt)).
