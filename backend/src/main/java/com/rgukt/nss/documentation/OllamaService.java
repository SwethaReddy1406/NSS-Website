
package com.rgukt.nss.documentation;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

@Service
public class OllamaService {

    private final RestClient restClient;
    private final String model;

    public OllamaService(
            @Value("${ollama.base-url}") String baseUrl,
            @Value("${ollama.model}") String model) {

        this.restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .build();

        this.model = model;
    }

    public Map<String, Object> getStatus() {

        Map<?, ?> response = restClient.get()
                .uri("/api/tags")
                .retrieve()
                .body(Map.class);

        if (response == null) {
            throw new IllegalStateException(
                    "Ollama returned an empty response."
            );
        }

        List<?> models = (List<?>) response.get("models");

        boolean modelAvailable = models != null &&
                models.stream().anyMatch(item ->
                        item instanceof Map<?, ?> modelInfo &&
                        model.equals(modelInfo.get("name"))
                );

        return Map.of(
                "connected", true,
                "model", model,
                "modelAvailable", modelAvailable,
                "message", modelAvailable
                        ? "Ollama and the configured model are ready."
                        : "Ollama is running, but the configured model is missing."
        );
    }

    public String generateResponse(String prompt) {

        if (prompt == null || prompt.isBlank()) {
            throw new IllegalArgumentException(
                    "Generation prompt cannot be empty."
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
                "model", model,
                "messages", List.of(
                        Map.of(
                                "role", "system",
                                "content", systemInstruction
                        ),
                        Map.of(
                                "role", "user",
                                "content", prompt + "\n/no_think"
                        )
                ),
                "stream", false,
                "keep_alive", "10m",
                "options", Map.of(
                        "temperature", 0.1,
                        "num_predict", 1600,
                        "num_ctx", 4096
                )
        );

        Map<?, ?> response = restClient.post()
                .uri("/api/chat")
                .body(request)
                .retrieve()
                .body(Map.class);

        if (response == null ||
                !(response.get("message") instanceof Map<?, ?> message)) {

            throw new IllegalStateException(
                    "Ollama returned an invalid response."
            );
        }

        Object content = message.get("content");

        if (!(content instanceof String result) || result.isBlank()) {
            throw new IllegalStateException(
                    "Ollama returned empty generated content."
            );
        }

        return result.trim();
    }
}

