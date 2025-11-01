FROM nginx:alpine

COPY dist/rack-manager/browser/ /usr/share/nginx/html/

COPY nginx/default.conf /etc/nginx/conf.d/default.conf

EXPOSE 8080
