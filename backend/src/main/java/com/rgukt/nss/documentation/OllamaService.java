
package com.rgukt.nss.documentation;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

@Service
public class OllamaService {

    private final RestClient restClient;
    private final String apiKey;
    private final String model;

    public OllamaService(
            @Value("${gemini.api-key:}") String apiKey,
            @Value("${gemini.model:gemini-3.8-flash}") String model) {

        this.apiKey = apiKey;
        this.model = model;

        this.restClient = RestClient.builder()
                .baseUrl("https://generativelanguage.googleapis.com")
                .build();
    }

    public Map<String, Object> getStatus() {

        if (apiKey == null || apiKey.isBlank()) {
            return Map.of(
                    "connected", false,
                    "model", model,
                    "modelAvailable", false,
                    "message", "Gemini API key is not configured."
            );
        }

        Map<?, ?> response = restClient.get()
                .uri("/v1beta/models/{model}", model)
                .header("x-goog-api-key", apiKey)
                .retrieve()
                .body(Map.class);

        if (response == null) {
            throw new IllegalStateException(
                    "Gemini returned an empty status response."
            );
        }

        return Map.of(
                "connected", true,
                "model", model,
                "modelAvailable", true,
                "message", "Gemini API and configured model are ready."
        );
    }

    public String generateResponse(String prompt) {

        if (prompt == null || prompt.isBlank()) {
            throw new IllegalArgumentException(
                    "Generation prompt cannot be empty."
            );
        }

        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalStateException(
                    "Gemini API key is not configured."
            );
        }

        String systemInstruction = """
                You are a professional institutional documentation
                editor for the National Service Scheme (NSS),
                Rajiv Gandhi University of Knowledge Technologies,
                Basar, Telangana, India.

                YOUR RESPONSIBILITY:

                Convert the information supplied by the coordinator
                into a well-written, formal institutional document.

                STRICT FACTUAL RULES:

                1. The supplied information is the only source of facts.
                2. Never invent activities, events, dates, places or names.
                3. Never invent participants, attendance or statistics.
                4. Never invent achievements, results or impact.
                5. Never invent feedback, challenges or solutions.
                6. Never invent decisions, approvals or future plans.
                7. Never assume that an activity was successful.
                8. Never convert objectives into completed achievements.
                9. Do not infer activities from an activity title.
                10. Do not fill missing information with assumptions.
                11. Omit sections that have no supporting information.
                12. Preserve every supplied number and factual detail.

                WRITING QUALITY:

                1. Use formal professional Indian English.
                2. Correct spelling, grammar and punctuation.
                3. Correct obvious typographical errors without
                   changing the intended meaning.
                4. Convert brief notes into complete sentences.
                5. Write connected, meaningful paragraphs.
                6. Arrange information in a logical sequence.
                7. Use suitable headings for the document type.
                8. Avoid repetition and unnecessary descriptions.
                9. Avoid generic promotional language.
                10. Do not merely copy questionnaire labels as sentences.

                IMPORTANT:

                Improve the LANGUAGE, not the FACTS.

                For example:
                Input: "Campaign about environment and clean surroundings."

                Acceptable:
                "An environmental awareness campaign focusing on
                the importance of maintaining clean surroundings
                was conducted."

                Not acceptable:
                Adding tree plantation, waste collection, guest
                speeches or participant feedback when these were
                not mentioned in the supplied information.

                FINAL VERIFICATION:

                Before returning the document, verify that every
                factual statement can be traced to the supplied input.
                Remove any sentence containing unsupported information.

                Return only the final document.
                Do not explain your writing process.
                """;

        Map<String, Object> request = Map.of(
                "systemInstruction",
                Map.of(
                        "parts",
                        List.of(
                                Map.of("text", systemInstruction)
                        )
                ),

                "contents",
                List.of(
                        Map.of(
                                "role", "user",
                                "parts",
                                List.of(
                                        Map.of("text", prompt)
                                )
                        )
                ),

                "generationConfig",
                Map.of(
                        "temperature", 0.1,
                        "maxOutputTokens", 4096
                )
        );

        Map<?, ?> response = restClient.post()
                .uri("/v1beta/models/{model}:generateContent", model)
                .header("x-goog-api-key", apiKey)
                .header("Content-Type", "application/json")
                .body(request)
                .retrieve()
                .body(Map.class);

        if (response == null ||
                !(response.get("candidates") instanceof List<?> candidates)
                || candidates.isEmpty()) {

            throw new IllegalStateException(
                    "Gemini returned no generated candidates."
            );
        }

        Object candidateObject = candidates.get(0);

        if (!(candidateObject instanceof Map<?, ?> candidate)
                || !(candidate.get("content") instanceof Map<?, ?> content)
                || !(content.get("parts") instanceof List<?> parts)) {

            throw new IllegalStateException(
                    "Gemini returned an invalid response."
            );
        }

        StringBuilder result = new StringBuilder();

        for (Object partObject : parts) {

            if (partObject instanceof Map<?, ?> part
                    && part.get("text") instanceof String text) {

                result.append(text);
            }
        }

        if (result.toString().isBlank()) {
            throw new IllegalStateException(
                    "Gemini returned empty generated content."
            );
        }

        return result.toString().trim();
    }
}

