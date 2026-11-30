import { Container, Heading, Link, Section, Text } from '@radix-ui/themes'
import { Link as RouterLink } from 'react-router'

/** Shown by RequireRole when the user is logged in but their role may not open the page. */
export default function ForbiddenPage() {
  return (
    <Container size="3" px="4">
      <Section size="2">
        <Heading as="h1" size="8" mb="2">Ligipääs keelatud</Heading>
        <Text as="p">
          Sul pole selle lehe vaatamiseks õigusi. <Link asChild className="tap-target"><RouterLink to="/">Tagasi üritustele</RouterLink></Link>
        </Text>
      </Section>
    </Container>
  )
}
