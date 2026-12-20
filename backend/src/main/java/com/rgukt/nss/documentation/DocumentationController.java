
package com.rgukt.nss.documentation;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/documentation")
public class DocumentationController {

    private final OllamaService ollamaService;

    private static final Set<String> DOCUMENT_TYPES = Set.of(
            "ACTIVITY_REPORT",
            "MONTHLY_REPORT",
            "ANNUAL_REPORT",
            "MINUTES_OF_MEETING",
            "PERMISSION_LETTER",
            "BUDGET_PLAN"
    );

    public DocumentationController(OllamaService ollamaService) {
        this.ollamaService = ollamaService;
    }

    // ------------------------------------------------
    // AI STATUS
    // ------------------------------------------------

    @GetMapping("/ai/status")
    public Map<String, Object> getAiStatus() {
        try {
            return ollamaService.getStatus();
        } catch (Exception exception) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Cannot connect to the Gemini API. Check Gemini configuration.",
                    exception
            );
        }
    }

    // ------------------------------------------------
    // AI TEST
    // ------------------------------------------------

    @PostMapping("/ai/test")
    public Map<String, String> testAi(
            @RequestBody Map<String, String> request) {

        String prompt = request.get("prompt");

        if (prompt == null || prompt.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Prompt is required."
            );
        }

        if (prompt.length() > 10000) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Prompt is too long."
            );
        }

        try {
            return Map.of(
                    "response",
                    ollamaService.generateResponse(prompt)
            );
        } catch (Exception exception) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "AI generation failed. Check Gemini API configuration.",
                    exception
            );
        }
    }

    // ------------------------------------------------
    // GENERATE DOCUMENT
    // ------------------------------------------------

    @PostMapping("/generate")
    public Map<String, String> generateDocument(
            @RequestBody Map<String, Object> request) {

        Object typeObject = request.get("documentType");
        Object answersObject = request.get("answers");

        if (!(typeObject instanceof String documentType)
                || !DOCUMENT_TYPES.contains(documentType)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Select a valid document type."
            );
        }

        if (!(answersObject instanceof Map<?, ?> answers)
                || answers.isEmpty()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Questionnaire answers are required."
            );
        }

        StringBuilder details = new StringBuilder();

        for (Map.Entry<?, ?> entry : answers.entrySet()) {

            if (!(entry.getKey() instanceof String key)
                    || entry.getValue() == null) {
                continue;
            }

            String value = String.valueOf(entry.getValue()).trim();

            if (!value.isBlank()) {
                details.append(key)
                        .append(": ")
                        .append(value)
                        .append("\n");
            }
        }

        if (details.length() == 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Please provide questionnaire details."
            );
        }

        if (details.length() > 10000) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Questionnaire details are too long."
            );
        }

        try {
            String generated;

            if ("ACTIVITY_REPORT".equals(documentType)) {
                generated = generateActivityReport(answers);
            } else {
                generated = generateGeneralDocument(
                        documentType,
                        details.toString()
                );
            }

            if (generated == null || generated.isBlank()) {
                throw new IllegalStateException(
                        "Document generation returned empty content."
                );
            }

            return Map.of(
                    "document", generated,
                    "documentType", documentType
            );

        } catch (ResponseStatusException exception) {
            throw exception;
        } catch (Exception exception) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Document generation failed. Check Gemini API configuration.",
                    exception
            );
        }
    }

    // ------------------------------------------------
    // ACTIVITY REPORT
    // ------------------------------------------------

    private String generateActivityReport(Map<?, ?> answers) {

        String activityTitle = getAnswer(answers, "activityTitle");
        String date = getAnswer(answers, "date");
        String venue = getAnswer(answers, "venue");
        String unit = getAnswer(answers, "unit");
        String objectives = getAnswer(answers, "objectives");
        String participants = getAnswer(answers, "participants");
        String description = getAnswer(answers, "description");
        String outcomes = getAnswer(answers, "outcomes");
        String attendance = getAnswer(answers, "attendance");

        if (activityTitle.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Activity title is required."
            );
        }

        if (objectives.isBlank()
                || objectives.split("\\s+").length < 4) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Please provide a complete objective explaining what the activity aimed to achieve."
            );
        }

        if (description.isBlank()
                || description.split("\\s+").length < 5) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Please describe what actually happened during the activity in at least five words."
            );
        }

        if (!participants.isBlank()) {
            try {
                int count = Integer.parseInt(participants);

                if (count < 0) {
                    throw new ResponseStatusException(
                            HttpStatus.BAD_REQUEST,
                            "Participant count cannot be negative."
                    );
                }

            } catch (NumberFormatException exception) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Enter a valid whole-number participant count."
                );
            }
        }

        List<String> attendanceIds = parseAttendanceIds(attendance);

        String prompt = """
                DOCUMENT TYPE: NSS ACTIVITY REPORT

                Prepare a formal activity report for the National
                Service Scheme of Rajiv Gandhi University of
                Knowledge Technologies, Basar, Telangana.

                INFORMATION PROVIDED BY THE COORDINATOR:

                ACTIVITY TITLE:
                %s

                OBJECTIVE:
                %s

                DESCRIPTION OF WHAT ACTUALLY HAPPENED:
                %s

                OUTCOMES:
                %s

                WRITING INSTRUCTIONS:

                1. Write in formal professional Indian English.
                2. Correct spelling, grammar and punctuation.
                3. Convert brief notes into connected paragraphs.
                4. Present information in a logical sequence.
                5. Use clear and professional institutional language.
                6. Avoid repetition and unnecessary descriptions.
                7. Improve language without changing the facts.

                FACTUAL RESTRICTIONS:

                1. Use only the information supplied above.
                2. Never invent guests, speakers or participants.
                3. Never invent activities or execution details.
                4. Never invent achievements or measurable results.
                5. Never invent feedback or participant reactions.
                6. Never invent dates, names or locations.
                7. An objective describes an intention, not a result.
                8. Do not claim an objective was achieved unless
                   the supplied outcomes explicitly support it.
                9. Do not infer activities from the title.
                10. Do not add unsupported details to make the
                    report appear longer.
                11. Do not include attendance or participant counts.
                12. Do not repeat the activity title as a new fact.

                REQUIRED REPORT STRUCTURE:

                OBJECTIVE

                Write one meaningful paragraph explaining the
                supplied objective.

                DESCRIPTION OF ACTIVITIES

                Write connected paragraphs explaining only what
                the coordinator has described as having happened.
                Maintain the original meaning and sequence.

                OUTCOMES

                Include this section only when actual outcomes
                have been supplied. Do not convert objectives
                into outcomes.

                CONCLUSION

                Write a short conclusion based only on the
                documented activity. Do not introduce new claims.

                FINAL CHECK:

                Every factual statement must be supported by
                the coordinator's information.
                Omit unsupported or unavailable information.
                Do not add placeholders.
                Do not include the institutional heading.
                Do not use Markdown formatting.

                Return only the report sections.
                """.formatted(
                activityTitle,
                objectives,
                description,
                outcomes.isBlank()
                        ? "No outcome information supplied."
                        : outcomes
        );

        String narrative = ollamaService.generateResponse(prompt);

        if (narrative == null || narrative.isBlank()) {
            throw new IllegalStateException(
                    "AI returned an empty activity narrative."
            );
        }

        StringBuilder report = new StringBuilder();

        report.append(
                "RAJIV GANDHI UNIVERSITY OF KNOWLEDGE TECHNOLOGIES\n"
        );
        report.append("BASAR, TELANGANA\n");
        report.append("NATIONAL SERVICE SCHEME (NSS)\n");
        report.append("Motto: NOT ME BUT YOU\n\n");

        report.append("ACTIVITY REPORT\n\n");

        if (!date.isBlank()) {
            report.append("DATE: ")
                    .append(date)
                    .append("\n\n");
        }

        report.append("ACTIVITY: ")
                .append(activityTitle)
                .append("\n\n");

        if (!unit.isBlank()) {
            report.append("NSS UNIT: ")
                    .append(unit)
                    .append("\n\n");
        }

        if (!venue.isBlank()) {
            report.append("VENUE: ")
                    .append(venue)
                    .append("\n\n");
        }

        report.append(narrative.trim()).append("\n\n");

        if (!attendanceIds.isEmpty()) {
            report.append("ATTENDANCE:\n");

            for (String id : attendanceIds) {
                report.append(id).append("\n");
            }

            report.append("\n");
        }

        if (!participants.isBlank()) {
            report.append("TOTAL COUNT: ")
                    .append(participants)
                    .append("\n");
        }

        return report.toString().trim();
    }

    // ------------------------------------------------
    // ATTENDANCE PARSING
    // ------------------------------------------------

    private List<String> parseAttendanceIds(String attendance) {

        List<String> ids = new ArrayList<>();

        if (attendance == null || attendance.isBlank()) {
            return ids;
        }

        String[] entries = attendance.split("[,;\\r\\n]+");

        for (String entry : entries) {

            String id = entry.trim();

            id = id.replaceFirst("(?i)^ID\\s*:\\s*", "");
            id = id.replaceFirst("^[-*•]\\s*", "");

            if (!id.isBlank() && !ids.contains(id)) {
                ids.add(id);
            }
        }

        return ids;
    }

    // ------------------------------------------------
    // GENERAL DOCUMENTS
    // ------------------------------------------------

    private String generateGeneralDocument(
            String documentType,
            String details) {

        String commonRules = """
                ROLE:

                You are an experienced institutional documentation
                writer preparing official National Service Scheme
                documents for Rajiv Gandhi University of Knowledge
                Technologies, Basar, Telangana, India.

                YOUR TASK:

                Transform the coordinator's questionnaire information
                into a complete, professionally written document
                appropriate for the selected document type.

                LANGUAGE AND PRESENTATION:

                1. Use formal professional Indian English.
                2. Correct spelling, grammar and punctuation.
                3. Correct obvious typographical errors.
                4. Preserve the intended meaning of every answer.
                5. Convert brief notes into complete sentences.
                6. Organize related information into paragraphs.
                7. Use meaningful headings and subheadings.
                8. Maintain a logical flow between paragraphs.
                9. Avoid repetition and unnecessary descriptions.
                10. Avoid generic promotional statements.
                11. Do not simply reproduce questionnaire labels.
                12. Use an appropriate official-document tone.

                STRICT FACTUAL ACCURACY:

                1. The questionnaire information is the only source
                   of factual information.
                2. Never invent names, dates, venues or events.
                3. Never invent activities or execution details.
                4. Never invent participant categories or statistics.
                5. Never invent achievements or measurable results.
                6. Never invent feedback, challenges or solutions.
                7. Never invent decisions or responsibilities.
                8. Never invent approvals or confirmations.
                9. Never invent future plans or recommendations.
                10. Never assume an activity was successful.
                11. Never convert objectives into achieved outcomes.
                12. Do not infer information from titles alone.
                13. Do not calculate or assume missing figures.
                14. Omit sections that have no supporting information.
                15. Do not create fictional institutional details.

                IMPORTANT DISTINCTION:

                Improving language is allowed.
                Introducing new facts is not allowed.

                EXAMPLE:

                Input:
                "Capaign about environment and clean surroundings"

                Acceptable:
                Correct the spelling and express the supplied
                environmental-awareness and clean-surroundings
                information in a professional sentence.

                Not acceptable:
                Adding tree plantation, waste collection, workshops,
                guest speeches or participant feedback when those
                details were not supplied.

                FINAL VERIFICATION:

                Check every factual statement against the supplied
                questionnaire information.
                Preserve all supplied numerical values.
                Remove unsupported claims and repeated information.
                Return only the completed document.
                Do not explain the generation process.
                Do not use Markdown symbols such as # or **.
                """;

        String documentInstructions;

        switch (documentType) {

            case "MONTHLY_REPORT":
                documentInstructions = """
                        DOCUMENT: MONTHLY NSS ACTIVITY REPORT

                        Prepare a formal monthly report using the
                        coordinator's supplied information.

                        REPORT STRUCTURE:

                        1. INTRODUCTION

                        Introduce the reporting month, year and NSS
                        unit only when these details are supplied.
                        Briefly state the reporting scope.
                        Do not invent a reporting period.

                        2. ACTIVITIES CONDUCTED

                        Describe the activities explicitly supplied.
                        Present them in chronological order when
                        dates are available.
                        Convert short activity notes into connected,
                        meaningful paragraphs.
                        Explain only the execution details provided.
                        Do not add activities based on assumptions.

                        3. VOLUNTEER PARTICIPATION

                        Present the participation figures and
                        volunteer details supplied by the coordinator.
                        Preserve all numerical values accurately.
                        Do not invent participant categories,
                        attendance figures or volunteer experiences.

                        4. MAJOR ACHIEVEMENTS AND HIGHLIGHTS

                        Include only achievements explicitly reported.
                        Distinguish activities conducted from their
                        actual results.
                        Do not describe an activity as an achievement
                        unless the supplied information supports it.

                        5. CHALLENGES FACED

                        Include only the challenges explicitly supplied.
                        Do not invent reasons, difficulties or solutions.

                        6. ADDITIONAL REMARKS AND FUTURE PLANS

                        Include only the remarks and future plans
                        provided by the coordinator.
                        Do not create recommendations or future
                        commitments independently.

                        7. CONCLUSION

                        Write a concise conclusion summarizing the
                        information documented in the report.
                        Do not introduce new facts or repeat the
                        introduction word for word.

                        MONTHLY REPORT WRITING REQUIREMENTS:

                        - Use connected formal paragraphs.
                        - Use headings to organize the report.
                        - Avoid a question-and-answer format.
                        - Avoid simply listing questionnaire answers.
                        - Combine related information naturally.
                        - Maintain chronological order where possible.
                        - Do not repeat the same activity in multiple
                          sections unless necessary for clarity.
                        - Omit sections without supporting information.
                        - Do not invent monthly activities, dates,
                          achievements, statistics or feedback.
                        - Do not add generic statements to increase
                          the length of the report.
                        - Keep the report informative and professional.

                        The report must accurately reflect what the
                        coordinator actually supplied, not what an
                        ideal NSS monthly report might normally contain.
                        """;
                break;

            case "ANNUAL_REPORT":
                documentInstructions = """
                        DOCUMENT: ANNUAL NSS REPORT

                        Prepare a formal annual report using only
                        the supplied information.

                        Use the following structure where supported:

                        1. INTRODUCTION
                        2. OVERVIEW OF NSS ACTIVITIES
                        3. MONTH-WISE OR CHRONOLOGICAL ACTIVITY DETAILS
                        4. VOLUNTEER PARTICIPATION
                        5. MAJOR ACHIEVEMENTS
                        6. CHALLENGES FACED
                        7. FUTURE PLANS AND RECOMMENDATIONS
                        8. CONCLUSION

                        WRITING REQUIREMENTS:

                        - Organize activities chronologically when
                          dates or months are available.
                        - Write connected formal paragraphs.
                        - Combine related information without repetition.
                        - Preserve all supplied dates and figures.
                        - Include achievements only when supported.
                        - Distinguish completed activities from plans.
                        - Omit sections without supporting information.
                        - Never invent annual totals, missing activities,
                          achievements or recommendations.
                        - Do not assume that every month had activities.

                        Return a coherent institutional annual report.
                        """;
                break;

            case "MINUTES_OF_MEETING":
                documentInstructions = """
                        DOCUMENT: MINUTES OF NSS MEETING

                        Prepare formal and accurate meeting minutes.

                        Use the following sections where information
                        is available:

                        1. MEETING DETAILS
                        2. AGENDA
                        3. MATTERS DISCUSSED
                        4. DECISIONS TAKEN
                        5. ACTION ITEMS AND RESPONSIBILITIES
                        6. CONCLUSION

                        REQUIREMENTS:

                        - Use formal meeting-record language.
                        - Preserve supplied names, dates and details.
                        - Clearly distinguish discussions from decisions.
                        - Include responsibilities only when supplied.
                        - Do not convert a discussion into a decision.
                        - Do not invent resolutions or action items.
                        - Omit sections without supporting information.
                        """;
                break;

            case "PERMISSION_LETTER":
                documentInstructions = """
                        DOCUMENT: OFFICIAL NSS PERMISSION LETTER

                        Prepare a formal institutional permission letter.

                        Use the following structure where information
                        is available:

                        1. SENDER DETAILS
                        2. RECIPIENT DETAILS
                        3. DATE
                        4. SUBJECT
                        5. FORMAL SALUTATION
                        6. PURPOSE AND ACTIVITY DETAILS
                        7. POLITE REQUEST FOR PERMISSION
                        8. FORMAL CLOSING
                        9. SENDER NAME AND DESIGNATION

                        REQUIREMENTS:

                        - Use respectful and professional language.
                        - State the purpose of the request clearly.
                        - Convert supplied details into a coherent letter.
                        - Do not invent recipient names or addresses.
                        - Do not invent dates, venues or activity details.
                        - Do not claim permission has already been granted.
                        - Do not create fictional signatures or designations.
                        - Omit unavailable personal details rather than
                          inserting invented placeholders.
                        """;
                break;

            case "BUDGET_PLAN":
                documentInstructions = """
                        DOCUMENT: NSS BUDGET PLAN

                        Prepare a clear and professional budget document.

                        Use the following sections where supported:

                        1. INTRODUCTION AND PURPOSE
                        2. PROPOSED EXPENDITURE
                        3. ITEM-WISE BUDGET DETAILS
                        4. FUNDING REQUIREMENTS
                        5. FINANCIAL OBSERVATIONS
                        6. CONCLUSION

                        REQUIREMENTS:

                        - Present supplied financial information clearly.
                        - Preserve all amounts and quantities exactly.
                        - Use an item-wise structure where appropriate.
                        - Distinguish estimated and confirmed costs.
                        - Do not invent prices or quantities.
                        - Do not assume funding has been approved.
                        - Do not calculate unsupported totals.
                        - Do not introduce expenses not supplied.
                        - Omit unavailable financial information.
                        """;
                break;

            default:
                throw new IllegalArgumentException(
                        "Unsupported document type: " + documentType
                );
        }

        String prompt = commonRules
                + "\n\n"
                + documentInstructions
                + "\n\nCOORDINATOR'S QUESTIONNAIRE INFORMATION:\n"
                + details
                + "\n\nPrepare the final institutional document now.";

        return ollamaService.generateResponse(prompt);
    }

    // ------------------------------------------------
    // SAFE QUESTIONNAIRE VALUE ACCESS
    // ------------------------------------------------

    private String getAnswer(Map<?, ?> answers, String key) {

        Object value = answers.get(key);

        if (value == null) {
            return "";
        }

        return String.valueOf(value).trim();
    }
}

