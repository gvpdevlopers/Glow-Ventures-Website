import { Navigate, useParams } from "react-router-dom";
import DevelopmentService from "../components/public/services/DevelopmentService";
import SeoService from "../components/public/services/SeoService";
import MarketingService from "../components/public/services/MarketingService";
import ContentService from "../components/public/services/ContentService";
import { getServiceDetail } from "../components/public/services/serviceDetails";
import "../styles/service-detail.css";
import "../styles/services-final-cta.css";
import "../styles/content-page-rhythm.css";

const PAGES = { marketing: <MarketingService/>, seo: <SeoService/>, development: <DevelopmentService/>, content: <ContentService/> };

export default function ServiceDetail() {
 const { serviceSlug } = useParams();
 const service = getServiceDetail(serviceSlug);
 const page = service && PAGES[service.key];
 return page || <Navigate to="/services" replace/>;
}
