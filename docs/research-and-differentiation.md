# SahiSuno: product research and differentiation

Research notes for the voice-first screen guide. Reviewed 30 November 2026.

## What already exists

| Product or work | Documented capability | Product implication |
| --- | --- | --- |
| Google Gemini Live | Live voice conversations can share a mobile screen or camera and answer questions about it. | Screen sharing plus voice Q&A is useful, but is not enough by itself to distinguish SahiSuno. |
| Microsoft Copilot Vision | During voice chat, users can share a desktop screen and ask questions; Microsoft documents visual explanations and step-by-step help. | A general screen guide also overlaps with established assistant features. |
| Be My Eyes / Be My AI | Describes images and screens, offers follow-up questions, and can connect users to human visual assistance. | Visual description is a category, not SahiSuno’s strongest claim. |
| ExplorAR (ACM Multimedia 2025) | A small study with 18 older adults explored situated, trial-and-error app learning and reported stronger confidence and fewer errors for its prototype than its comparison conditions. | Learn-by-doing with supported recovery is promising, but this is early evidence and should not be presented as proof that SahiSuno improves outcomes. |
| Synapse (ACM IMWUT 2022) | Demonstrated interactive tutorials with trial-and-error support for older smartphone users. | The broader research direction already exists; SahiSuno should implement it in a lightweight, on-demand, multilingual screen coach. |

## Recommendation

Position SahiSuno as a **patient digital-skills coach**, rather than another assistant that can see a screen. Its loop is:

1. The user asks for help with a real task.
2. SahiSuno gives one visible action and a short reason.
3. The user tries it themselves.
4. SahiSuno checks the newly shared screen, acknowledges success only when visible, or diagnoses the wrong turn and offers one recovery step.

This supports independence: the user remains in control of each action and learns what the control does. It also directly addresses the product’s repeated-instruction and context problems.

## Built in this prototype

- Added **I tried it** and **I’m stuck** feedback actions after a screen-based answer.
- The follow-up includes the recent chat and current screen, so the AI can check progress or recover from the current state instead of restarting the task.
- Learning-mode instructions request one control/action plus a short reason, require visual evidence before declaring success, and discourage repeating the same failed instruction.
- Existing voice, screen share, language selector, text fallback, and local privacy controls remain in place.

This is a functional prototype loop, not a validated adaptive-learning system. It does not yet score mastery or prove learning transfer.

## Next features, in order

| Priority | Feature | Why it adds value | Safe first version |
| --- | --- | --- | --- |
| 1 | Task memory card | Makes continuity visible and avoids losing the learner’s goal. | Show the active goal and last completed step; save locally; offer “forget this task.” |
| 2 | Scam and sensitive-action shield | Digital independence also requires knowing when to stop. | Warn when a visible screen asks for an OTP, password, payment, or urgent transfer; explain the risk and tell the user to verify through an official channel. Never click or submit. |
| 3 | Mixed-language voice | People often mix English app labels with their preferred language. | Accept code-switched speech and keep exact on-screen button labels in their original script while explaining them in the chosen language. |
| 4 | Practice and teach-back | Builds recall without risking a real account or payment. | Practice on simulated screens, then ask the learner to repeat a task unaided; report steps completed and where help was needed. |
| 5 | Adaptive pace | Keeps explanations patient without repeating unwanted instructions. | Let the learner choose “one step at a time” or “short answer”; learn only from explicit feedback and provide a reset. |

## Privacy and evaluation guardrails

- Keep chat memory on device, user-controlled, and erasable. Do not persist screen frames.
- State clearly that screen frames and recent conversation may be sent to the configured AI provider during screen guidance.
- Do not infer age, disability, literacy, or confidence from voice or screen data. Let the user choose pace and language.
- For a hackathon evaluation, test a few everyday tasks with volunteers: completion without intervention, number of repeated instructions, recovery after a deliberate wrong turn, and whether the learner can repeat the task later without prompts. Ask permission before recording; do not collect passwords, OTPs, or personal account screens.

## Sources

- Google, [Talk naturally with Gemini Live](https://support.google.com/gemini/answer/15274899?hl=en-al).
- Microsoft, [Use vision in Microsoft Copilot](https://support.microsoft.com/en-us/microsoft-365-copilot/use-vision-microsoft-365-copilot).
- Be My Eyes, [Using Be My AI on desktop](https://support.bemyeyes.com/hc/en-us/articles/48284651305489-Using-Be-My-AI-on-desktop).
- ExplorAR, [paper and study details](https://arxiv.org/abs/2508.01282) and [full paper](https://www.mingmingfan.com/papers/MM25-ExploreAR.pdf).
- Synapse, [paper abstract](https://arxiv.org/abs/2209.09596).
- [Digital Literacy Education for Older Adults: A Scoping Review](https://doi.org/10.1002/pra2.1081).
