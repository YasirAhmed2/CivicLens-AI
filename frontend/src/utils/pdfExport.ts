import { jsPDF } from 'jspdf';
import type { ComplaintRecord } from '../types/civic';

export function exportComplaintPdf(complaint: ComplaintRecord): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 50;

  const addSectionTitle = (title: string) => {
    if (y > 730) {
      doc.addPage();
      y = 50;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(title, margin, y);
    y += 8;
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y, pageWidth - margin, y);
    y += 16;
  };

  const addWrapped = (label: string, text: string) => {
    if (y > 740) {
      doc.addPage();
      y = 50;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(51, 65, 85);
    doc.text(`${label}:`, margin, y);
    y += 14;

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    const lines = doc.splitTextToSize(text || '—', maxWidth) as string[];
    doc.text(lines, margin, y);
    y += lines.length * 13 + 10;
  };

  // Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 84, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text('CivicLens AI — Municipal Issue Brief', margin, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `Ticket ${complaint.ticket_id}  |  Origin: ${
      complaint.is_sample ? 'SAMPLE DEMONSTRATION RECORD' : 'VERIFIED CITIZEN SUBMISSION'
    }  |  Generated: ${new Date().toLocaleString()}`,
    margin,
    58,
  );

  y = 110;

  addSectionTitle('Verified Complaint Record');
  addWrapped('Issue Title', complaint.title);
  addWrapped(
    'Classification & Routing',
    `Category: ${complaint.category}   |   Priority: ${complaint.priority}   |   Status: ${complaint.status}   |   Department: ${complaint.department}`,
  );
  addWrapped(
    'Location',
    `${complaint.location}${
      complaint.latitude !== null && complaint.longitude !== null
        ? ` (${complaint.latitude.toFixed(5)}, ${complaint.longitude.toFixed(5)})`
        : ''
    }`,
  );
  addWrapped('Citizen Description', complaint.description);
  if (complaint.internal_notes) {
    addWrapped('Internal Municipal Notes', complaint.internal_notes);
  }

  if (complaint.ai_analysis) {
    const ai = complaint.ai_analysis;
    addSectionTitle('Gemini AI Provisional Assessment (Advisory Only)');
    addWrapped(
      'AI Metadata',
      `Model: ${ai.model_used}  |  Confidence: ${Math.round(ai.confidence * 100)}%  |  Provisional Priority: ${ai.severity}  |  Human Review Required: ${
        ai.requires_human_review ? 'Yes' : 'No'
      }`,
    );
    addWrapped('Potential Impact', ai.potential_impact);
    addWrapped('Recommended Action', ai.recommended_action);
    if (ai.visual_evidence.length > 0) {
      addWrapped('Observed Visual Evidence', ai.visual_evidence.join('; '));
    }
    if (ai.uncertain_observations.length > 0) {
      addWrapped(
        'Uncertain Observations / Gaps',
        ai.uncertain_observations.join('; '),
      );
    }
    if (ai.risk_assessment.guardrail_note) {
      addWrapped('Risk Guardrail Notice', ai.risk_assessment.guardrail_note);
    }
  }

  doc.save(`${complaint.ticket_id}-brief.pdf`);
}
