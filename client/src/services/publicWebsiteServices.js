import publicApi from "./publicApi";

const getPublicServices = async () => {
  const response = await publicApi.get("/services/public");
  return response.data;
};

export default { getPublicServices };
