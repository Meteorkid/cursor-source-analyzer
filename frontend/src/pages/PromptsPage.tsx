import { useState, useEffect } from 'react';
import { Title, Text, Stack, Card, Badge, Group, Loader, Center, Code, Accordion } from '@mantine/core';
import ErrorState from '../components/ErrorState';

interface Reference {
  type: string;
  description: string;
  example: string;
}

interface PromptSection {
  id: string;
  name: string;
  description: string;
  source?: string;
  confidence?: string;
  references?: Reference[];
  details?: string[];
}

interface PromptsData {
  title?: string;
  description?: string;
  sections: PromptSection[];
}

export default function PromptsPage() {
  const [data, setData] = useState<PromptsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch('/api/prompts');
      const json = await res.json();
      setData(json);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  if (loading) return <Center h={400}><Loader /></Center>;
  if (error || !data) return <ErrorState onRetry={fetchData} />;

  return (
    <Stack gap="xl">
      <div>
        <Title order={2}>{data.title || '提示词工程'}</Title>
        {data.description && <Text c="dimmed" size="sm" mt={4}>{data.description}</Text>}
      </div>

      <Accordion variant="separated">
        {data.sections.map((section) => (
          <Accordion.Item key={section.id} value={section.id}>
            <Accordion.Control>
              <Group>
                <Text fw={600}>{section.name}</Text>
                <Group gap={4}>
                  {section.confidence && (
                    <Badge size="xs" color={section.confidence === 'confirmed' ? 'green' : 'yellow'}>{section.confidence}</Badge>
                  )}
                  {section.source && <Badge size="xs" variant="outline">{section.source}</Badge>}
                </Group>
              </Group>
            </Accordion.Control>
            <Accordion.Panel>
              <Text size="sm" c="dimmed" mb="md">{section.description}</Text>

              {section.references && section.references.length > 0 && (
                <Stack gap="sm" mb="md">
                  {section.references.map((ref, i) => (
                    <Card key={i} withBorder p="sm">
                      <Group justify="space-between" mb={4}>
                        <Text fw={500} size="sm">{ref.type}</Text>
                      </Group>
                      <Text size="xs" c="dimmed" mb={4}>{ref.description}</Text>
                      <Code block p="xs" style={{ whiteSpace: 'pre-wrap', fontSize: 11 }}>
                        {ref.example}
                      </Code>
                    </Card>
                  ))}
                </Stack>
              )}

              {section.details && section.details.length > 0 && (
                <Stack gap={4}>
                  {section.details.map((d, i) => (
                    <Text key={i} size="xs">- {d}</Text>
                  ))}
                </Stack>
              )}
            </Accordion.Panel>
          </Accordion.Item>
        ))}
      </Accordion>
    </Stack>
  );
}
