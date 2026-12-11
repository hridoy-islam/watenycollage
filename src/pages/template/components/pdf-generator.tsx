import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  pdf,
  Image
} from '@react-pdf/renderer';
import moment from 'moment';
import { DATE_FORMAT } from '@/lib/date-utils';

// Mock data to replace variables and placeholders
const MOCK_DATA: Record<string, string> = {
  name: 'Jane Doe',
  title: 'Ms',
  firstName: 'Jane',
  lastName: 'Doe',
  phone: '+1 (555) 123-4567',
  dateOfBirth: moment('1990-05-15').format(DATE_FORMAT),
  email: 'jane.doe@example.com',
  nationality: 'American',
  countryOfResidence: 'Canada',

  postalAddressLine1: '123 Main St',
  postalAddressLine2: 'Apt 4B',
  postalCity: 'New York',
  postalCountry: 'USA',
  postalPostCode: '10001',
  emergencyAddress: '789 Pine Rd, Vancouver, CA',
  emergencyContactNumber: '+1 (555) 987-6543',
  emergencyEmail: 'emergency.contact@example.com',
  emergencyFullName: 'John Smith',
  emergencyRelationship: 'Brother',
  admin: 'Medicare Link',
  adminEmail: 'info@medicarelink.co.uk',
  applicationStatus: 'applied',
  applicationDate: '2025-05-15',
  'signature id="1"': '/demosign.png', // 👈 will be rendered as an Image
  'courseCode="1"': 'Computer Science',
  todayDate: moment().format(DATE_FORMAT),
  applicationTitle: 'Care Worker'
};

// PDF styles
const styles = StyleSheet.create({
  page: {
    flexDirection: 'column',
    backgroundColor: '#FFFFFF',
    padding: 30
  },
  section: {
    margin: 10,
    padding: 10,
    flexGrow: 1
  },
  logoContainer: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-start'
  },
  logo: {
    width: 150,
    height: 46,
    objectFit: 'contain',
    marginLeft: 20
  },
  subject: {
    fontSize: 16,
    marginBottom: 15,
    fontWeight: 'bold'
  },
  body: {
    fontSize: 12,
    lineHeight: 1.5,
    textAlign: 'justify',
    marginBottom: 6
  },
  signature: {
    width: 120,
    height: 60,
    marginVertical: 10,
    objectFit: 'contain'
  }
});

// Function to render body text with placeholders
const renderBody = (body: string) => {
  const lines = body.split('\n');

  return lines.map((line, i) => {
    const placeholderRegex = /\[([^\]]+)\]/g;
    const segments: (string | JSX.Element)[] = [];
    let lastIndex = 0;
    let match;
    let hasImage = false;

    while ((match = placeholderRegex.exec(line)) !== null) {
      const key = match[1];
      const value = MOCK_DATA[key];

      if (match.index > lastIndex) {
        segments.push(line.slice(lastIndex, match.index));
      }

      if (value) {
        if (key.startsWith('signature') || value.match(/\.(png|jpg|jpeg|gif|webp)$/i)) {
          segments.push(
            <Image key={`${i}-${key}`} src={value} style={styles.signature} />
          );
          hasImage = true;
        } else {
          segments.push(value);
        }
      }

      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < line.length) {
      segments.push(line.slice(lastIndex));
    }

    if (hasImage) {
      return <View key={i}>{segments}</View>;
    }

    return (
      <Text key={i} style={styles.body}>
        {segments}
      </Text>
    );
  });
};

// PDF Document component
const EmailPDF = ({ subject, body }: { subject: string; body: string }) => (
  <Document>
    <Page size="A4" style={styles.page}>
      {/* Logo Top Left */}
      <View style={styles.logoContainer}>
        <Image src="/logo.png" style={styles.logo} />
      </View>

      <View style={styles.section}>
        {/* <Text style={styles.subject}>Subject: {subject}</Text> */}
        {renderBody(body)}
      </View>
    </Page>
  </Document>
);

// Function to generate and download PDF
export const downloadEmailPDF = async (subject: string, body: string) => {
  try {
    const blob = await pdf(<EmailPDF subject={subject} body={body} />).toBlob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `email-template-${moment().format('YYYY-MM-DD-HHmm')}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Error generating PDF:', error);
    throw error;
  }
};
