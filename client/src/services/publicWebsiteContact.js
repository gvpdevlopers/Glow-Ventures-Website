import publicApi from "./publicApi";

const createContactSubmission = async (submission) => {
  const response = await publicApi.post("/contact-submissions", submission);
  return response.data;
};

export default { createContactSubmission };
