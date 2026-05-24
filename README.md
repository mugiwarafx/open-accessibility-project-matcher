# Open Accessibility Project Matcher

Final project for the Building AI course.

## Summary

Open Accessibility Project Matcher is a small AI tool that turns informal accessibility needs ("we need a simple tablet app for people with multiple sclerosis") into structured project candidates: a suggested project type, similar existing tools, required skills, a confidence score, and a flag for human review when the request is sensitive.

## Background

Many real accessibility needs never become real projects. They come from associations, caregivers, public services, schools, and disabled users themselves, but they are usually written in plain language, scattered across emails and meetings, and disconnected from the open-source volunteers who could actually build something.

The problem this project tries to help with:

* Accessibility needs are often vague and hard to turn into a clear project brief.
* The same kind of need is requested again and again, often without anyone noticing that a similar open tool already exists.
* Volunteers, developers, and designers do not always know where to start or which skills are needed.
* Health and disability data is sensitive, so a fully automated pipeline is not appropriate.

This is personal motivation too. I work on accessibility, civic tech, and open public infrastructure (for example tools around public transport and disability associations), and I keep seeing the same gap between "we need this" and "here is a project anyone can join".

## How is it used?

The tool is meant to be used by:

* Disability associations writing down a need.
* Public services or city halls collecting accessibility requests.
* Volunteer developers looking for a project to contribute to.
* Course or hackathon organisers who want to turn ideas into project briefs.

Typical flow:

1. A user submits an accessibility need in plain language.
2. The system classifies the need into a category (web accessibility, cognitive accessibility, AAC, plain language, etc.).
3. The system searches for similar past needs and project templates.
4. The system suggests a project type and a list of required skills.
5. The system returns a confidence score.
6. Low-confidence or health-related cases are flagged for human review.
7. A short public project brief is drafted.

Example input:

> A local disability association needs a simple tablet activity app for people with multiple sclerosis. It should work on iPad, have large buttons, avoid cognitive overload, and support exercises used by staff during sessions.

Example output:

```json
{
  "need": "Simple cognitive exercises for people with multiple sclerosis on iPad",
  "matched_project_type": "Accessible cognitive stimulation web app",
  "similar_existing_projects": [
    "cognitive-games-pwa",
    "large-button-accessible-ui-kit",
    "offline-first-caregiver-dashboard"
  ],
  "required_skills": [
    "accessibility UX",
    "frontend development",
    "clinical or neuropsychology validation",
    "iPad testing"
  ],
  "confidence": 0.74,
  "human_review_needed": true,
  "reason": "The request involves health-related use, so expert validation is required."
}
```

## Data sources and AI methods

For the course demo, the project uses a small synthetic dataset of accessibility needs and project templates (see `data/needs.csv` and `data/project_templates.csv`). No real personal data is used.

The AI side is built in increasing levels of sophistication, so the project can grow over time:

| Level | Method | What it does |
| ----- | ----- | ----- |
| 1 | Keyword rules | Maps simple words ("screen reader", "tablet", "easy read") to a category. Easy to explain, easy to audit. |
| 2 | Text similarity | Represents each need and each project template as a vector (TF-IDF) and recommends the closest template. |
| 3 | Supervised classifier | Once enough labelled data exists, train a small classifier to predict category, project type, and risk level. |
| 4 | LLM-assisted brief | Use a language model to draft a readable project brief from the structured output, always with a human review step. |

The current demo implements levels 1 and 2 in two places:

* `matcher.py` for the command line.
* `web/index.html` for the browser. The web demo runs fully client-side, with no backend and no data sent anywhere. It can be hosted on GitHub Pages as is.

## Run it locally

No dependencies required. Python 3.10+ for the CLI, any modern browser for the web demo.

Command line:

```bash
git clone https://github.com/mugiwarafx/open-accessibility-project-matcher.git
cd open-accessibility-project-matcher
python3 matcher.py "Our association needs a simple tablet app with large buttons for cognitive exercises"
```

Web demo:

```bash
cd web
python3 -m http.server 8000
# then open http://localhost:8000
```

Or just open `web/index.html` directly in a browser. Everything runs client-side.

## Challenges

This project does not solve accessibility on its own. It is a triage helper, not a decision maker. Important limits:

* It cannot replace disabled users, caregivers, clinicians, or accessibility experts.
* It will misunderstand needs written in vague or non-standard language.
* It may suggest something that is technically feasible but socially or ethically inappropriate.
* It must handle privacy carefully, because requests often include disability, health, or personal information.
* It should not push rare needs down just because they appear less often in the data. Fairness across different kinds of disability is a real concern.

For these reasons, every suggestion ships with a confidence score and, when needed, a "human review required" flag.

## What next?

Possible next steps:

* Add a real intake form and a simple web UI.
* Collect anonymised, consented examples of accessibility needs together with disability associations.
* Train a proper classifier once a small labelled dataset exists.
* Add an LLM step that drafts a readable project brief from the structured output.
* Connect the matcher to existing open-source registries so it can recommend real repositories, not only templates.
* Explore using it as the intake layer for a wider accessibility project pipeline.

To grow this further I would need:

* Help from accessibility experts and disability associations to validate categories and risk levels.
* Volunteers for frontend, UX, and basic ML.
* Feedback from disabled users on whether the suggestions actually make sense.

## Acknowledgments

* Building AI course by Reaktor and University of Helsinki.
* Inspiration from disability associations and public accessibility work.
* Project templates and category names are written by the author for demo purposes and do not represent any specific organisation.
