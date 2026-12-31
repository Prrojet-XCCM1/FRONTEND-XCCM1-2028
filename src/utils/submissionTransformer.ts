import { Submission, Exercise, Question } from '@/types/exercise';
import { CourseData, Section, Chapter, Paragraph } from '@/types/course';

/**
 * Transforms a submission and its exercise into a CourseData object
 * compatible with the PDF and Docx generators.
 */
/** Les textes du rapport, dans les deux langues du site. */
const TEXTES = {
    fr: {
        statement: 'Énoncé', answer: "Réponse de l'étudiant", noAnswer: '(Aucune réponse fournie)',
        points: 'Points', comment: 'Commentaire', expected: 'Réponse correcte attendue',
        feedback: 'Correction et commentaires', question: 'Question', questions: 'Questions et réponses',
        notGraded: 'Non noté', student: 'Étudiant', email: 'E-mail', notProvided: 'Non renseigné',
        submittedOn: 'Date de soumission', score: 'Score global', status: 'Statut',
        graded: 'Corrigé', pending: 'En attente de correction', title: 'Soumission',
        category: 'Examen / Exercice', platform: 'Plateforme XCCM', end: 'Fin du rapport de soumission.',
    },
    en: {
        statement: 'Statement', answer: "Student's answer", noAnswer: '(No answer given)',
        points: 'Points', comment: 'Comment', expected: 'Expected correct answer',
        feedback: 'Correction and feedback', question: 'Question', questions: 'Questions and answers',
        notGraded: 'Not graded', student: 'Student', email: 'Email', notProvided: 'Not provided',
        submittedOn: 'Submission date', score: 'Overall score', status: 'Status',
        graded: 'Graded', pending: 'Awaiting grading', title: 'Submission',
        category: 'Exam / Exercise', platform: 'XCCM Platform', end: 'End of the submission report.',
    },
};

export const transformSubmissionToCourseData = (submission: Submission, exercise: Exercise, locale: string = 'fr'): CourseData => {
    const tx = locale === 'en' ? TEXTES.en : TEXTES.fr;
    // Format date
    const submittedDate = new Date(submission.submittedAt).toLocaleDateString(locale === 'en' ? 'en-US' : 'fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });

    // Create sections based on questions
    const sections: Section[] = [];

    // Group questions by some logic if needed, but for now we put all in one "Détails" section
    // or we can treat each question as a Chapter if we want a structured layout

    const chapters: Chapter[] = exercise.questions.map((question, index) => {
        const answer = submission.answers.find(a => a.questionId === question.id);

        const paragraphs: Paragraph[] = [];

        // 1. Question Text
        paragraphs.push({
            title: tx.statement,
            content: question.text,
            notions: []
        });

        // 2. Student Answer
        const answerText = answer ? answer.answer : tx.noAnswer;
        paragraphs.push({
            title: tx.answer,
            content: answerText,
            notions: []
        });

        // 3. Feedback/Correction (if graded)
        if (submission.graded || answer?.feedback || answer?.points !== undefined) {
            let feedbackContent = "";
            if (answer?.points !== undefined) {
                feedbackContent += `${tx.points}: ${answer.points} / ${question.points}\n`;
            }
            if (answer?.feedback) {
                feedbackContent += `${tx.comment}: ${answer.feedback}`;
            }
            if (question.correctAnswer && !question.type.includes('TEXT')) {
                feedbackContent += `\n${tx.expected}: ${question.correctAnswer}`;
            }

            if (feedbackContent) {
                paragraphs.push({
                    title: tx.feedback,
                    content: feedbackContent,
                    notions: []
                });
            }
        }

        return {
            title: `${tx.question} ${index + 1}`, // Or maybe truncate(question.text)
            paragraphs: paragraphs
        };
    });

    sections.push({
        title: tx.questions,
        chapters: chapters,
        paragraphs: []
    });

    // Intro text with score details
    const scoreText = submission.score !== undefined
        ? `${submission.score} / ${submission.maxScore} (${Math.round((submission.score / submission.maxScore) * 100)}%)`
        : tx.notGraded;

    const introduction = `
        ${tx.student}: ${submission.studentName}
        ${tx.email}: ${submission.studentEmail || tx.notProvided}
        ${tx.submittedOn}: ${submittedDate}
        ${tx.score}: ${scoreText}
        ${tx.status}: ${submission.graded ? tx.graded : tx.pending}
    `;

    return {
        id: submission.id,
        title: `${tx.title}: ${exercise.title}`,
        category: tx.category,
        image: "", // Could pass an image if available
        viewCount: 0,
        likeCount: 0,
        downloadCount: 0,
        author: {
            name: tx.platform,
            image: ""
        },
        introduction: introduction,
        conclusion: tx.end,
        learningObjectives: [],
        sections: sections
    };
};
